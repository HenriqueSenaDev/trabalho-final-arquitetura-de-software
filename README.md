# PersonalHealth

Histórico e monitoramento de saúde (Arquitetura de Software 2026.2, Equipe 7).

O código segue **somente os diagramas C4** do [`docs/arquitetura/workspace.dsl`](docs/arquitetura/workspace.dsl) (Structurizr; as imagens de cada vista estão em [`docs/arquitetura/diagramas`](docs/arquitetura/diagramas)): cada contêiner do C2 é um pacote, cada grupo de classes do C4 é uma pasta e cada classe tem o nome que está no diagrama. Para explicar uma parte do código, abra o diagrama e a pasta de mesmo nome.

## Contêineres (C2)

| Contêiner | Pacote | Tecnologia |
| --- | --- | --- |
| Aplicativo cliente | `apps/mobile` | Expo (React Native) |
| Core API | `apps/api` | NestJS, Clean Architecture |
| Processador de eventos e lembretes | `apps/worker` | Node.js (TypeScript) |
| Banco relacional | `packages/database` | PostgreSQL 17 + Prisma |
| Armazenamento de anexos | serviço `attachments-storage` | MinIO (compatível com S3) |
| Serviço de backup e restauração | `apps/backup` | Node.js (TypeScript): cron + API HTTP |
| Repositório de backup | serviço `backup-storage` | MinIO separado (compatível com S3) |
| Provedor de notificações | externo | adaptador `http` (ou `console` em desenvolvimento) |

`packages/contracts` guarda os contratos entre contêineres: o `ReminderChangedEvent` (Core API → worker) e o `RestoreBundleRequest`/`RestoreBundleResponse` (Core API → serviço de backup).

## Core API: grupo do diagrama → pasta

```text
apps/api/src/
├── entrada-http/            Entrada HTTP · Core API: SessionGuard, HoldersController, HealthRecordsController,
│                            TimelineController, IndicatorsController, RemindersController
├── acesso-conta/            Acesso à Conta: ResolveSession, RecoverAccess, RevokeDevice; portas SessionRepository,
│                            RecoveryChannel, AuditTrail
├── persistencia-sessoes/    Persistência de sessões: PrismaSessionRepository, PrismaAuditTrail
├── canal-recuperacao/       Canal de recuperação: PasswordRecoveryChannel
├── historico/               Histórico: HealthRecord, ConsultationDetails, Treatment e os casos de uso
├── adaptador-persistencia/  Adaptador de persistência: PrismaHealthRecord/Treatment/IndicatorRepository
├── adaptador-anexos/        Adaptador de anexos: S3AttachmentStorage
├── linha-do-tempo/          Linha do Tempo: ListTimelineUseCase, TimelinePage, TimelineItem, TimelineQuery
├── leitura-historico/       Leitura do histórico: PrismaTimelineQuery
├── indicadores/             Indicadores: Indicator, RecordIndicator, ListIndicators, IndicatorRepository
├── lembretes/               Lembretes: Reminder, Schedule/Reschedule/Cancel/ListReminders, ReminderRepository
├── persistencia-lembretes/  Persistência de lembretes: PrismaReminderRepository
├── comunicacao-worker/      Comunicação com o worker: ReminderWorkerGateway, HttpReminderWorkerGateway,
│                            ReminderChangedEvent
├── recuperacao-dados/       Recuperação de dados: RecoveryController, RestoreBundleUseCase, BackupGateway,
│                            HttpBackupGateway
├── infra/                   não aparece no diagrama: erros, conexão com o banco, validação dos DTOs
└── app.module.ts            composição: liga cada porta ao adaptador ("implementa" no diagrama)
```

As dependências apontam para dentro: domínio e casos de uso (`acesso-conta`, `historico`, `lembretes`, `indicadores`, `linha-do-tempo` e as portas dos outros grupos) não importam NestJS, Prisma, Express nem o SDK do S3. O teste `apps/api/test/unidade/arquitetura.spec.ts` confere isso a cada `pnpm test`.

## Worker: grupo do diagrama → pasta

```text
apps/worker/src/
├── entrada-http/            Entrada HTTP · Worker: ReminderWorkerController (POST /reminder-events)
├── calculador/              Calculador de intervalos e agendamentos: ReminderScheduleHandler,
│                            ReviseReminderScheduleUseCase, ReminderScheduleReader
├── agendamento-generico/    Agendamento genérico de avisos: ReminderSchedule
├── disparador/              Disparador de avisos: NotificationDispatcher, DispatchDueNoticeUseCase,
│                            ScheduledNotification e as portas
├── persistencia/            Persistência do worker: PrismaReminderScheduleReader,
│                            PrismaScheduledNotificationRepository, PrismaEligibilityReader
├── adaptador-notificacoes/  Adaptador de notificações: HttpNotificationProvider (e o Console, de desenvolvimento)
└── main.ts                  composição
```

## Serviço de backup e restauração: grupo do diagrama → pasta

```text
apps/backup/src/
├── entrada-http/   Entrada HTTP de recuperação: BackupRecoveryController (POST /recoveries)
├── agendador/      Agendador de backups: BackupCron
├── gerenciador/    Gerenciador de bundles: CreateBundleUseCase, RecoverBundleUseCase e as portas
│                   BackupRecordsStore, BackupAttachmentStore, BackupBundleStore
├── adaptadores/    SqlBackupRecordsStore, S3BackupAttachmentStore, S3BundleStore (+ cifragem AES-256-GCM)
└── main.ts         composição
```

- **Geração (cron):** a cada `BACKUP_INTERVAL_MINUTES`, o `BackupCron` aciona o `CreateBundleUseCase` para cada titular. Ele lê os registros (consultas, exames e anexos, tratamentos, medições) numa leitura coerente, copia o conteúdo dos anexos do bucket operacional e grava o bundle cifrado em `holders/<holderId>/bundles/<bundleId>/` no repositório de backup. O id do bundle é o instante da geração (`20261206T221500123Z`).
- **Recuperação:** `POST /recovery/bundles/:bundleId/restore` na Core API → `HttpBackupGateway` → `POST /recoveries` no serviço de backup, com o segredo `BACKUP_SERVICE_TOKEN`. O `RecoverBundleUseCase` confere a integridade de todos os anexos antes de mexer em qualquer coisa, restaura os anexos e depois troca os registros do titular numa transação.
- Sessões, auditoria, lembretes e agendamentos são operacionais e não entram no bundle. Os registros voltam com os mesmos ids, então os lembretes existentes continuam ligados às suas origens.

## Fluxo de um aviso

1. O app chama `POST /health-records` com `reminder.minutesBefore`. `CreateHealthRecordUseCase` grava a consulta e chama `ScheduleReminderUseCase`.
2. `ScheduleReminderUseCase` grava o `Reminder` (versão 1) e publica o `ReminderChangedEvent` pela `ReminderWorkerGateway`. O `HttpReminderWorkerGateway` manda o evento ao worker por HTTP.
3. No worker, `ReminderWorkerController` repassa o evento ao `ReminderScheduleHandler`. `ReviseReminderScheduleUseCase` confere a versão vigente no banco, calcula os horários com `ReminderSchedule` (único ou periódico) e troca os `ScheduledNotification` pendentes.
4. O `NotificationDispatcher` roda a cada ciclo. `DispatchDueNoticeUseCase` reserva os vencidos (`FOR UPDATE SKIP LOCKED`), revalida estado, versão e aparelho ativo pelo `EligibilityReader` e envia um aviso genérico, sem conteúdo clínico, com chave de idempotência por agendamento.
5. Remarcar, mudar o aviso, cancelar ou excluir gera uma versão nova do lembrete. O worker cancela a agenda da versão anterior, e o disparador não entrega aviso de versão substituída.

**Aviso no aparelho:** ao entrar, o app pede permissão de notificação e usa o push token do aparelho (`expo-notifications`) como `deviceId` da sessão. Com `NOTIFICATION_PROVIDER=http`, o `HttpNotificationProvider` envia o aviso genérico ao serviço de push da Expo para cada aparelho com sessão ativa, com a chave de idempotência do agendamento. Sair do aparelho revoga a sessão e, com ela, o destino. No navegador, sem permissão ou no Expo Go para Android (que não recebe push remoto desde o SDK 53; use um development build), o app entra com um identificador local e não recebe avisos.

**Comunicação direta:** o lembrete é gravado antes de o evento sair. Se o worker estiver fora do ar, a operação do titular segue e a Core API registra um aviso no log; ao iniciar, o worker reconcilia todos os lembretes ativos e refaz a agenda que faltar.

## O que o código tem além dos diagramas

O `workspace.dsl` atual **não** tem estas classes. Elas existem no código porque as telas ou os fluxos precisaram delas, e devem entrar no DSL com a tag `Corrigido` (ou sair do código) quando o modelo for revisado:

- `GetHealthRecordUseCase`, `UpdateHealthRecordUseCase` e `DeleteHealthRecordUseCase`, para a gerência de consultas do app (detalhe, editar, excluir). `HealthRecord.revise(command)` e os métodos `update`, `delete` e `findByHolderAndAttachmentId` no repositório.
- `ListRemindersUseCase`, para o detalhe da consulta mostrar o aviso.
- `PasswordRecoveryChannel`, o adaptador do `RecoveryChannel` (que o diagrama marca como lacuna). A prova é e-mail + senha. Trocar por um canal com código muda só esse arquivo.
- `TreatmentRepository.findByHolderAndId`, sem o qual "alterar tratamento" não tem como carregar o agregado.
- `title` e `detail` no `TimelineItem`, para a linha do tempo ter o que mostrar.
- `ConsoleNotificationProvider`, para desenvolver sem provedor externo.
- No Histórico, `SaveTreatmentUseCase` e `DeleteHealthRecordUseCase` também chamam `CancelReminderUseCase` (o C3 prevê "agendamento, atualização ou cancelamento"; o C4 só desenha a seta para `ScheduleReminderUseCase`).
- No serviço de backup: `BackupRecordsStore.holders()` (o cron precisa saber para quem gerar bundles) e o segredo compartilhado na entrada HTTP.

## Como rodar

Requisitos: Node.js 20+, pnpm e Docker.

```bash
pnpm install
cp .env.example .env
cp apps/mobile/.env.example apps/mobile/.env   # EXPO_PUBLIC_BASE_URL = endereço da API visto pelo aparelho
docker compose up -d                           # Postgres, MinIO dos anexos e MinIO do backup
pnpm db:deploy
pnpm db:seed                                   # contas e dados de demonstração

pnpm dev:worker    # Processador de eventos e lembretes em http://localhost:3100
pnpm dev:api       # Core API em http://localhost:3000
pnpm dev:backup    # Serviço de backup em http://localhost:3200 (antes, preencha BACKUP_ENCRYPTION_KEY no .env: openssl rand -base64 32)
pnpm dev:mobile    # Aplicativo (Expo)
```

Contas de demonstração: `ana@personalhealth.dev` / `senha-da-ana` (com consultas, exames, um tratamento e medições) e `bruno@personalhealth.dev` / `senha-do-bruno` (vazia).

> O schema foi refeito a partir dos diagramas. Num banco criado pela versão anterior, rode `pnpm db:reset` antes.

### Testes

```bash
pnpm test        # API: unidade + regras de arquitetura (jest). Worker e backup: unidade (node:test)
pnpm typecheck
```

## Endpoints da Core API

| Método | Rota | Classe |
| --- | --- | --- |
| POST | `/holders/recover` | `HoldersController.recover(proof, deviceId)`: abre a sessão do aparelho (rota pública) |
| DELETE | `/holders/me/devices/:deviceId` | `HoldersController.revoke`: sai do aparelho, que deixa de receber avisos |
| POST | `/health-records` | `CreateHealthRecordUseCase`: consulta, com `reminder.minutesBefore` opcional |
| GET · PATCH · DELETE | `/health-records/:id` | `Get/Update/DeleteHealthRecordUseCase`. No PATCH, campo ausente fica como está; `null` apaga um opcional e, em `reminder`, cancela o aviso |
| POST | `/health-records/uploads` | `RequestAttachmentUploadUseCase`: URL temporária para enviar o arquivo |
| POST | `/health-records/exams` | `FinalizeExamUseCase`: registra o exame e confere cada arquivo (posse, tamanho, conteúdo) |
| GET | `/health-records/attachments/:id` | `OpenAttachmentUseCase`: URL temporária de leitura |
| POST · PUT | `/treatments`, `/treatments/:id` | `SaveTreatmentUseCase`: cria ou revisa; agenda os avisos de dose |
| POST | `/treatments/:id/close` | `SaveTreatmentUseCase` com `closeAt`: encerra e cancela os avisos |
| GET | `/timeline` | `ListTimelineUseCase`: `kinds`, `from`, `to`, `cursor`, `timezone` |
| POST · GET | `/indicators` | `RecordIndicatorUseCase`, `ListIndicatorsUseCase` (`type`, `from`, `to`) |
| POST · GET | `/reminders` | `ScheduleReminderUseCase` (lembrete avulso), `ListRemindersUseCase` (`originId`) |
| PATCH | `/reminders/:id/reschedule`, `/reminders/:id/cancel` | `RescheduleReminderUseCase`, `CancelReminderUseCase` |
| POST | `/recovery/bundles/:bundleId/restore` | `RestoreBundleUseCase`: restaura o bundle do próprio titular (404 se não existe; 503 se o serviço de backup não responde) |

Erros: 400 formato (uma mensagem por campo), 401 sem sessão válida (a tentativa fica no `audit_trail`), 404 inexistente ou de outro titular (mesma resposta), 422 regra violada, 503 serviço externo indisponível.

## Aplicativo cliente

Três abas: **Início** (próxima consulta e linha do tempo com todos os tipos), **Consultas** (lista, busca, registro, edição e exclusão) e **Registros**:

- **Exame:** registra o exame com até 10 arquivos (PDF, JPEG ou PNG, 20 MB cada). Cada arquivo vai direto ao armazenamento de anexos pela URL temporária de `POST /health-records/uploads`, e `POST /health-records/exams` confere e grava. No detalhe, cada anexo abre por uma URL temporária de leitura.
- **Tratamento:** registra, revisa (`PUT`, o tratamento inteiro) e encerra; os avisos de dose saem pelo worker.
- **Medições:** registra e mostra a evolução por tipo e período (`GET /indicators?from=`).
- **Lembretes:** lista todos os avisos; os avulsos se criam, reagendam e cancelam ali.
- **Recuperar dados:** pede a restauração de um ponto de recuperação (`POST /recovery/bundles/:id/restore`).

Na linha do tempo, consulta e retorno abrem a consulta, exame abre o exame, tratamento abre as ações de revisar e encerrar, e medição abre a evolução. Todas as chamadas à Core API ficam em `apps/mobile/src/lib/api.ts`, que traduz os nomes da API (inglês, como nos diagramas) para os tipos das telas.

## O que ainda falta

- **Serviço de backup e restauração:** só o lado da Core API existe (`RecoveryController` → `HttpBackupGateway`). O contêiner de backup do C2/C3 não foi feito.
- **Agenda periódica sem término:** o worker calcula até 60 dias à frente. Ela é recalculada a cada alteração e a cada vez que o worker inicia.
