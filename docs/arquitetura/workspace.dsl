workspace "PersonalHealth" "Histórico e Monitoramento de Saúde — Arquitetura de Software 2026.2 — Equipe 7. Modelo único C4 (C1–C4), Clean Architecture e comunicação direta entre API e processador de lembretes." {

    !identifiers hierarchical
    !impliedRelationships false

    model {

        titular = person "Titular" "Pessoa que mantém e consulta o próprio histórico de saúde."

        provedor = softwareSystem "Provedor de notificações" "Serviço externo que entrega avisos ao dispositivo do titular." "External"


        armazenamentoExterno = softwareSystem "Serviço de armazenamento de anexos" "Armazena os anexos privados dos exames." "External" {
            objetos = container "Armazenamento de anexos" "Guarda os arquivos privados dos exames." "Bucket compatível com S3" "Storage,External"
        }
        armazenamentoBackup = softwareSystem "Serviço de armazenamento de backup" "Armazena cópias de segurança isoladas e cifradas." "External" {
            repoBackup = container "Repositório de backup" "Guarda bundles cifrados e isolados por usuário em armazenamento de baixo custo e acesso pouco frequente." "Bucket compatível com S3 · armazenamento de arquivo" "Storage,External"
        }

        sis = softwareSystem "PersonalHealth" "Organiza consultas, exames, tratamentos e medições. Oferece linha do tempo e lembretes pessoais." {

            app = container "Aplicativo cliente" "Permite ao titular registrar e consultar o histórico, recuperar a conta e receber avisos." "Aplicativo móvel" "Mobile"

            core = container "Core API" "Núcleo do servidor backend · monólito modular em Clean Architecture · conta, histórico, linha do tempo, indicadores, lembretes e recuperação · comunica alterações diretamente ao processador." "NestJS / TypeScript" {

                entrada = component "Entrada HTTP" "Valida a sessão e encaminha o comando com a identidade do titular." "Controladores HTTP" {

                    url "{workspace}/diagrams#C3-Core-Visao-Geral"

                }
                conta = component "Acesso à Conta" "Resolve a sessão ativa, recupera a conta individual e gerencia sessões e destinos por dispositivo." "Casos de uso" {

                }
                recuperacao = component "Recuperação de dados" "Solicita ao serviço de backup a recuperação do bundle do titular." "Domínio e casos de uso"
                historico = component "Histórico" "Registra consultas, exames e tratamentos. Valida retorno, anexos e frequência de doses." "Domínio e casos de uso" {

                }
                lembretes = component "Lembretes" "Gerencia lembretes genéricos, suas frequências e versões, e comunica alterações ao worker." "Domínio e casos de uso" {
                    url "{workspace}/diagrams#C4-Lembrete-Dose"
                }
                indicadores = component "Indicadores" "Registra medições manuais e consulta sua evolução por período." "Domínio e casos de uso" {

                }
                linhaTempo = component "Linha do Tempo" "Filtra e pagina os acontecimentos confirmados do titular." "Consulta de aplicação" {

                }

                comunicacaoWorker = component "Comunicação com o worker" "Envia eventos genéricos com tipo, frequência e versão diretamente ao worker." "Adaptador HTTP"

                anexosAdapter = component "Adaptador de anexos" "Implementa a porta de arquivos privados. Emite URLs temporárias e verifica o objeto enviado." "Adaptador de objetos (API compatível com S3)" {

                }

            }

            worker = container "Processador de eventos e lembretes" "Recebe eventos genéricos · cria agendamentos únicos ou periódicos · envia notificações." "Worker TypeScript" {

                entrada = component "Entrada HTTP do worker" "Recebe solicitações da Core API e as encaminha ao agendador." "Controladores HTTP"
                agendador = component "Calculador de intervalos e agendamentos" "Calcula e atualiza agendamentos de notificações únicas ou periódicas por versão." "Regras de agendamento" {
                    url "{workspace}/diagrams#C4-Eventos-Aviso"
                }
                disparador = component "Disparador de avisos" "Busca agendamentos vencidos e revalida versão, estado e destino antes de cada tentativa." "Processador agendado (NotificationDispatcher)" {
                    url "{workspace}/diagrams#C4-Eventos-Aviso"
                }
                adaptNotif = component "Adaptador de notificações" "Envia aviso genérico com chave estável por agendamento." "Adaptador externo (HttpNotificationProvider)" {
                    url "{workspace}/diagrams#C4-Eventos-Aviso"
                }

            }

            db = container "Banco relacional" "Guarda registros, sessões, agendamentos e referências de anexos." "PostgreSQL" "Database"
            backup = container "Serviço de backup e restauração" "Gera periodicamente bundles por usuário e recupera bundles mediante solicitação da API." "Cron + API" {
                entrada = component "Entrada HTTP de recuperação" "Recebe solicitações de recuperação da Core API." "Controladores HTTP"
                agendador = component "Agendador de backups" "Inicia periodicamente a geração de bundles por usuário." "Cron"
                gerenciador = component "Gerenciador de bundles" "Coordena a geração e restauração de bundles de dados e anexos por usuário." "Casos de uso"

            }
        }



        # reaproveitada nas figuras. Grupos = componente do C3 a que a classe
        # pertence. Tag "Corrigido" = classe adicionada ou alterada na revisão.

        group "Entrada HTTP · Core API" {
            sessionGuard = element "SessionGuard" "Adaptador HTTP" "authorize(token): HolderContext" "Codigo,Adaptador"
            holdersController = element "HoldersController" "Controlador" "recover(proof, deviceId): Session · revoke(context, deviceId)" "Codigo,Controlador"
            healthRecordsController = element "HealthRecordsController" "Controlador" "Recebe comandos autenticados para criar registros de saúde e encaminha os dados ao caso de uso de Histórico." "Codigo,Controlador,Corrigido"
            timelineController = element "TimelineController" "Controlador" "list(context, filter, cursor)" "Codigo,Controlador"
            indicatorsController = element "IndicatorsController" "Controlador" "record(context, dto) · list(context, filter)" "Codigo,Controlador"
            remindersController = element "RemindersController" "Controlador" "Recebe solicitações autenticadas para criar, reagendar e cancelar lembretes genéricos." "Codigo,Controlador,Corrigido"
        }

        group "Acesso à Conta · Core API" {
            resolveSessionUseCase = element "ResolveSessionUseCase" "Caso de uso" "execute(token): HolderContext" "Codigo,CasoDeUso,Corrigido"
            recoverAccessUseCase = element "RecoverAccessUseCase" "Caso de uso" "execute(proof, deviceId): Session" "Codigo,CasoDeUso"
            revokeDeviceUseCase = element "RevokeDeviceUseCase" "Caso de uso" "execute(holderId, deviceId)" "Codigo,CasoDeUso,Corrigido"
            sessionRepository = element "SessionRepository" "Porta" "active(token): HolderContext? · revokeDevice(holderId, deviceId) · open(holderId, deviceId): Session" "Codigo,Porta"
            recoveryChannel = element "RecoveryChannel" "Porta" "verify(proof): HolderId · Lacuna: adaptador depende do canal verificado (e-mail/SMS), não definido no documento" "Codigo,Porta"
            auditTrail = element "AuditTrail" "Porta" "recordDenied(route, at) · auditoria sem conteúdo clínico" "Codigo,Porta,Corrigido"
        }

        group "Persistência de sessões · Core API" {
            prismaSessionRepository = element "PrismaSessionRepository" "Adaptador relacional" "active(token): HolderContext? · revokeDevice(holderId, deviceId) · open(holderId, deviceId): Session" "Codigo,Adaptador"
            prismaAuditTrail = element "PrismaAuditTrail" "Adaptador relacional" "recordDenied(route, at)" "Codigo,Adaptador,Corrigido"
        }

        group "Histórico · Core API" {
            createHealthRecordUseCase = element "CreateHealthRecordUseCase" "Caso de uso" "Valida e persiste um registro de saúde; quando há aviso, solicita ao módulo Lembretes o agendamento correspondente." "Codigo,CasoDeUso"
            healthRecord = element "HealthRecord" "Agregado" "id, holderId, occurredAt, createdAt, version, attachments[] · create(command): HealthRecord · attach(verifiedAttachment)" "Codigo,Entidade,Corrigido"
            consultationDetails = element "ConsultationDetails" "Objeto de valor" "specialty, returnAt? · validateReturn(occurredAt)" "Codigo,Entidade"
            healthRecordRepository = element "HealthRecordRepository" "Porta" "create(record): Promise<void> · findByHolderAndId(holderId, id): HealthRecord?" "Codigo,Porta,Corrigido"
            requestAttachmentUploadUseCase = element "RequestAttachmentUploadUseCase" "Caso de uso" "execute(holderId, metadata): UploadUrl" "Codigo,CasoDeUso"
            finalizeExamUseCase = element "FinalizeExamUseCase" "Caso de uso" "execute(holderId, exam, keys): HealthRecord" "Codigo,CasoDeUso"
            openAttachmentUseCase = element "OpenAttachmentUseCase" "Caso de uso" "execute(holderId, attachmentId): DownloadUrl" "Codigo,CasoDeUso,Corrigido"
            attachmentStorage = element "AttachmentStorage" "Porta" "createUploadUrl(key, mimeType) · inspect(key): VerifiedObject · createDownloadUrl(key) · remove(keys)" "Codigo,Porta,Corrigido"
            saveTreatmentUseCase = element "SaveTreatmentUseCase" "Caso de uso" "Cria ou altera um tratamento e solicita a Lembretes a revisão dos avisos associados." "Codigo,CasoDeUso"
            treatment = element "Treatment" "Agregado" "id, holderId, startsAt, endsAt?, version · revise(command), close(at)" "Codigo,Entidade"
            treatmentRepository = element "TreatmentRepository" "Porta" "save(treatment)" "Codigo,Porta"
        }

        group "Agendamento genérico de avisos · Worker" {
            doseSchedule = element "ReminderSchedule" "Objeto de valor" "Define avisos únicos ou periódicos por instante inicial, intervalo e término opcional; calcula os horários de agendamento." "Codigo,Entidade,Corrigido"
        }

        group "Adaptador de persistência · Core API" {
            prismaHealthRecordRepository = element "PrismaHealthRecordRepository" "Adaptador relacional" "create(record): Promise<void> · findByHolderAndId(holderId, id)" "Codigo,Adaptador,Corrigido"
            prismaTreatmentRepository = element "PrismaTreatmentRepository" "Adaptador relacional" "save(treatment)" "Codigo,Adaptador"
            prismaIndicatorRepository = element "PrismaIndicatorRepository" "Adaptador relacional" "create(indicator) · listByHolder(holderId, type, period)" "Codigo,Adaptador"
        }

        group "Adaptador de anexos · Core API" {
            s3AttachmentStorage = element "S3AttachmentStorage" "Adaptador de objetos" "createUploadUrl(key, mimeType) · inspect(key): VerifiedObject · createDownloadUrl(key) · remove(keys)" "Codigo,Adaptador,Corrigido"
        }

        group "Linha do Tempo · Core API" {
            listTimelineUseCase = element "ListTimelineUseCase" "Caso de uso" "execute(holderId, filter, cursor): TimelinePage" "Codigo,CasoDeUso"
            timelinePage = element "TimelinePage" "Tipo de saída" "upcoming[], pastByMonth[] · nextCursor?, limite de 50 itens" "Codigo,Entidade"
            timelineItem = element "TimelineItem" "Tipo de saída" "id, originId, kind, occurredAt" "Codigo,Entidade"
            timelineQuery = element "TimelineQuery" "Porta de leitura" "page(holderId, filter, cursor)" "Codigo,Porta"
        }

        group "Leitura do histórico · Core API" {
            prismaTimelineQuery = element "PrismaTimelineQuery" "Adaptador de leitura" "page(holderId, filter, cursor)" "Codigo,Adaptador"
        }

        group "Indicadores · Core API" {
            recordIndicatorUseCase = element "RecordIndicatorUseCase" "Caso de uso" "execute(input): IndicatorProps" "Codigo,CasoDeUso"
            listIndicatorsUseCase = element "ListIndicatorsUseCase" "Caso de uso" "execute(holderId, type, period)" "Codigo,CasoDeUso"
            indicator = element "Indicator" "Agregado" "type, reading, measuredAt, createdAt · record(input): Indicator" "Codigo,Entidade"
            indicatorRepository = element "IndicatorRepository" "Porta" "create(indicator) · listByHolder(holderId, type, period)" "Codigo,Porta"
        }

        group "Lembretes · Core API" {
            scheduleReminderUseCase = element "ScheduleReminderUseCase" "Caso de uso" "Valida a solicitação, grava a versão do lembrete e comunica a alteração ao worker pela porta de integração." "Codigo,CasoDeUso,Corrigido"
            rescheduleReminderUseCase = element "RescheduleReminderUseCase" "Caso de uso" "Altera o instante do lembrete, incrementa sua versão e comunica a atualização ao worker." "Codigo,CasoDeUso"
            cancelReminderUseCase = element "CancelReminderUseCase" "Caso de uso" "Cancela o lembrete, invalida a versão anterior e informa o cancelamento ao worker." "Codigo,CasoDeUso"

            reminder = element "Reminder" "Agregado" "Mantém titular, origem, tipo, frequência única ou periódica, instante, estado e versão; valida alterações e cancelamentos." "Codigo,Entidade"
            reminderRepository = element "ReminderRepository" "Porta" "Contrato para salvar o lembrete e buscar a versão pertencente ao titular." "Codigo,Porta,Corrigido"

        }

        group "Persistência de lembretes · Core API" {
            prismaReminderRepository = element "PrismaReminderRepository" "Adaptador relacional" "Implementa a persistência e a consulta dos lembretes no banco relacional com Prisma." "Codigo,Adaptador,Corrigido"

        }

        group "Entrada HTTP · Worker" {
            workerController = element "ReminderWorkerController" "Controlador HTTP" "Recebe eventos de alteração pela API HTTP do worker e encaminha a solicitação ao processamento adequado." "Codigo,Controlador"
        }

        group "Comunicação com o worker · Core API" {
            reminderChangedEvent = element "ReminderChangedEvent" "Evento" "Evento genérico com aviso, titular, tipo, ação e versão; ao agendar ou reagendar inclui instante inicial, frequência única ou periódica, intervalo e término opcional." "Codigo,Evento"
            workerGateway = element "ReminderWorkerGateway" "Porta" "Porta usada pelo módulo Lembretes para comunicar alterações ao worker sem depender da implementação HTTP." "Codigo,Porta"
            workerExternal = element "Reminder Worker" "Serviço externo ao módulo" "Recebe eventos de alteração de lembretes por HTTP e gerencia os agendamentos de notificações." "Codigo,Adaptador"
            httpWorkerGateway = element "HttpReminderWorkerGateway" "Adaptador HTTP" "Implementa a porta de comunicação: serializa o evento e envia uma requisição HTTP direta ao worker." "Codigo,Adaptador"
        }

        group "Calculador de intervalos e agendamentos · Worker" {
            reviseOccurrencesHandler = element "ReminderScheduleHandler" "Handler" "Recebe eventos genéricos de criação, alteração ou cancelamento e aciona a revisão da agenda de avisos." "Codigo,Adaptador,Corrigido"
            reviseOccurrencesUseCase = element "ReviseReminderScheduleUseCase" "Caso de uso" "Valida a versão do aviso e cria, atualiza ou cancela agendamentos futuros únicos ou periódicos." "Codigo,CasoDeUso,Corrigido"
            scheduleSourceReader = element "ReminderScheduleReader" "Porta" "Porta que consulta a configuração genérica de frequência e a versão vigente do aviso." "Codigo,Porta,Corrigido"

        }

        group "Disparador de avisos · Worker" {
            notificationDispatcher = element "NotificationDispatcher" "Processador agendado" "Executa periodicamente o processamento dos agendamentos cujo horário chegou." "Codigo,Adaptador"
            dispatchDueNoticeUseCase = element "DispatchDueNoticeUseCase" "Caso de uso" "Reserva agendamentos vencidos, revalida estado e versão, envia avisos e registra o resultado." "Codigo,CasoDeUso,Corrigido"
            notificationDelivery = element "ScheduledNotification" "Entidade · reserva persistente" "Registro de um envio agendado: aviso, titular, tipo, instante, versão, estado, destino e tentativas." "Codigo,Entidade"
            deliveryRepository = element "ScheduledNotificationRepository" "Porta" "Porta para criar, atualizar e cancelar agendamentos, buscar vencimentos e registrar tentativas." "Codigo,Porta,Corrigido"
            eligibilityReader = element "EligibilityReader" "Porta" "Porta para verificar se origem, versão, estado e destino ainda permitem o envio." "Codigo,Porta,Corrigido"
            notificationProvider = element "NotificationProvider" "Porta" "Porta para solicitar a entrega de uma notificação genérica ao provedor externo." "Codigo,Porta"
        }

        group "Persistência do worker · Worker" {
            prismaScheduleSourceReader = element "PrismaReminderScheduleReader" "Adaptador relacional" "Consulta a configuração e versão do aviso genérico no banco para validar e recalcular sua agenda." "Codigo,Adaptador,Corrigido"

            prismaDeliveryRepository = element "PrismaScheduledNotificationRepository" "Adaptador relacional" "Persiste os agendamentos, reserva os vencidos para processamento e registra os resultados." "Codigo,Adaptador,Corrigido"
            prismaEligibilityReader = element "PrismaEligibilityReader" "Adaptador relacional" "Consulta estado, versão e destino necessários para confirmar a elegibilidade do agendamento." "Codigo,Adaptador,Corrigido"
        }

        group "Recuperação de dados · Core API" {
            recoveryController = element "RecoveryController" "Controlador HTTP" "restore(context, bundleId)" "Codigo,Controlador"
            restoreBundleUseCase = element "RestoreBundleUseCase" "Caso de uso" "execute(holderId, bundleId)" "Codigo,CasoDeUso"
            backupGateway = element "BackupGateway" "Porta" "restore(holderId, bundleId)" "Codigo,Porta"
            httpBackupGateway = element "HttpBackupGateway" "Adaptador HTTP" "restore(holderId, bundleId)" "Codigo,Adaptador"
        }

        group "Serviço de backup e restauração" {
            backupController = element "BackupRecoveryController" "Controlador HTTP" "Recebe da Core API a solicitação de restaurar um bundle identificado para um titular." "Codigo,Controlador"
            backupCron = element "BackupCron" "Agendador" "Aciona periodicamente a criação dos bundles de backup para os usuários." "Codigo,CasoDeUso"
            createBundleUseCase = element "CreateBundleUseCase" "Caso de uso" "Lê registros e anexos do titular, reúne uma cópia coerente e salva o bundle cifrado no repositório de backup." "Codigo,CasoDeUso"
            recoverBundleUseCase = element "RecoverBundleUseCase" "Caso de uso" "Recupera o bundle do titular e coordena a restauração dos registros e anexos correspondentes." "Codigo,CasoDeUso"
            recordsStore = element "BackupRecordsStore" "Porta" "Porta de leitura e restauração dos registros estruturados de um titular." "Codigo,Porta"
            attachmentStore = element "BackupAttachmentStore" "Porta" "Porta de leitura e restauração dos anexos de um titular no armazenamento operacional." "Codigo,Porta"
            bundleStore = element "BackupBundleStore" "Porta" "Porta para gravar e recuperar bundles de backup associados a um titular." "Codigo,Porta"
            sqlBackupRecords = element "SqlBackupRecordsStore" "Adaptador relacional" "Implementa a leitura e a restauração dos registros no banco relacional." "Codigo,Adaptador"
            s3BackupAttachments = element "S3BackupAttachmentStore" "Adaptador de objetos" "Implementa a leitura e a restauração dos anexos no bucket operacional compatível com S3." "Codigo,Adaptador"
            s3BundleStore = element "S3BundleStore" "Adaptador de objetos" "Implementa a gravação e a recuperação dos bundles no bucket separado de armazenamento de arquivo compatível com S3." "Codigo,Adaptador"
        }

        group "Adaptador de notificações · Worker" {
            httpNotificationProvider = element "HttpNotificationProvider" "Adaptador HTTP" "Envia a notificação ao provedor por HTTP, usando uma chave de idempotência estável por agendamento." "Codigo,Adaptador"
        }

        sessionGuard -> resolveSessionUseCase "valida sessão" "" "Codigo"
        sessionGuard -> holdersController "autoriza acesso" "" "Codigo"
        holdersController -> recoverAccessUseCase "aciona" "" "Codigo"
        holdersController -> revokeDeviceUseCase "aciona" "" "Codigo"
        resolveSessionUseCase -> sessionRepository "consulta" "" "Codigo"
        resolveSessionUseCase -> auditTrail "registra falha" "" "Codigo"
        recoverAccessUseCase -> recoveryChannel "verifica" "" "Codigo"
        recoverAccessUseCase -> sessionRepository "cria sessão" "" "Codigo"
        revokeDeviceUseCase -> sessionRepository "revoga sessão e destino" "" "Codigo"
        prismaSessionRepository -> sessionRepository "implementa" "" "Realizacao"
        prismaAuditTrail -> auditTrail "implementa" "" "Realizacao"

        healthRecordsController -> createHealthRecordUseCase "aciona" "" "Codigo"
        createHealthRecordUseCase -> healthRecord "cria" "" "Codigo"
        healthRecord -> consultationDetails "contém" "" "Codigo"

        createHealthRecordUseCase -> healthRecordRepository "persiste registro" "" "Codigo"
        prismaHealthRecordRepository -> healthRecordRepository "implementa" "" "Realizacao"

        healthRecordsController -> requestAttachmentUploadUseCase "aciona" "" "Codigo"
        healthRecordsController -> finalizeExamUseCase "aciona" "" "Codigo"
        healthRecordsController -> openAttachmentUseCase "aciona" "" "Codigo"
        requestAttachmentUploadUseCase -> attachmentStorage "solicita URL" "" "Codigo"
        finalizeExamUseCase -> attachmentStorage "confere objeto (posse, tamanho, conteúdo)" "" "Codigo"
        finalizeExamUseCase -> healthRecord "anexa" "" "Codigo"
        finalizeExamUseCase -> healthRecordRepository "persiste" "" "Codigo"
        openAttachmentUseCase -> healthRecordRepository "verifica titularidade" "" "Codigo"
        openAttachmentUseCase -> attachmentStorage "gera URL de leitura" "" "Codigo"
        s3AttachmentStorage -> attachmentStorage "implementa" "" "Realizacao"

        saveTreatmentUseCase -> treatment "altera" "" "Codigo"
        saveTreatmentUseCase -> treatmentRepository "grava" "" "Codigo"

        prismaTreatmentRepository -> treatmentRepository "implementa" "" "Realizacao"


        reviseOccurrencesHandler -> reviseOccurrencesUseCase "aciona" "" "Codigo"
        reviseOccurrencesUseCase -> scheduleSourceReader "confere versão vigente" "" "Codigo"
        reviseOccurrencesUseCase -> doseSchedule "calcula" "" "Codigo"
        reviseOccurrencesUseCase -> deliveryRepository "Cria, atualiza ou cancela agendamentos" "" "Codigo"
        reviseOccurrencesUseCase -> notificationDelivery "Define os agendamentos futuros" "" "Codigo"

        prismaScheduleSourceReader -> scheduleSourceReader "implementa" "" "Realizacao"


        timelineController -> listTimelineUseCase "aciona" "" "Codigo"
        listTimelineUseCase -> timelinePage "retorna" "" "Codigo"
        timelinePage -> timelineItem "agrupa" "" "Codigo"
        listTimelineUseCase -> timelineQuery "consulta" "" "Codigo"
        prismaTimelineQuery -> timelineQuery "implementa" "" "Realizacao"

        indicatorsController -> recordIndicatorUseCase "aciona" "" "Codigo"
        indicatorsController -> listIndicatorsUseCase "consulta" "" "Codigo"
        recordIndicatorUseCase -> indicator "cria" "" "Codigo"
        recordIndicatorUseCase -> indicatorRepository "grava" "" "Codigo"
        listIndicatorsUseCase -> indicatorRepository "lê" "" "Codigo"
        prismaIndicatorRepository -> indicatorRepository "implementa" "" "Realizacao"

       
        remindersController -> scheduleReminderUseCase "aciona" "" "Codigo"
        remindersController -> rescheduleReminderUseCase "reagenda" "" "Codigo"
        remindersController -> cancelReminderUseCase "cancela" "" "Codigo"

        scheduleReminderUseCase -> reminder "altera" "" "Codigo"
        rescheduleReminderUseCase -> reminder "altera" "" "Codigo"
        cancelReminderUseCase -> reminder "altera" "" "Codigo"
        scheduleReminderUseCase -> reminderRepository "persiste" "" "Codigo"
        rescheduleReminderUseCase -> reminderRepository "persiste" "" "Codigo"
        cancelReminderUseCase -> reminderRepository "persiste" "" "Codigo"


        prismaReminderRepository -> reminderRepository "implementa" "" "Realizacao"


        saveTreatmentUseCase -> scheduleReminderUseCase "Solicita revisão dos lembretes" "" "Codigo"
        createHealthRecordUseCase -> scheduleReminderUseCase "Solicita agendamento do aviso" "" "Codigo"
        scheduleReminderUseCase -> reminderChangedEvent "Cria evento de alteração" "" "Codigo"
        rescheduleReminderUseCase -> reminderChangedEvent "Cria evento de reagendamento" "" "Codigo"
        cancelReminderUseCase -> reminderChangedEvent "Cria evento de cancelamento" "" "Codigo"
        workerGateway -> reminderChangedEvent "Transmite" "" "Codigo"
        workerController -> reminderChangedEvent "Recebe" "" "Codigo"
        scheduleReminderUseCase -> workerGateway "Comunica alteração de lembrete" "" "Codigo"
        rescheduleReminderUseCase -> workerGateway "Comunica alteração de lembrete" "" "Codigo"
        cancelReminderUseCase -> workerGateway "Solicita cancelamento" "" "Codigo"
        httpWorkerGateway -> workerGateway "implementa" "" "Realizacao"
        httpWorkerGateway -> workerController "Envia evento por HTTP" "HTTP / JSON" "Codigo"
        httpWorkerGateway -> workerExternal "Envia evento por HTTP" "HTTP / JSON" "Codigo"
        workerController -> reviseOccurrencesHandler "Encaminha alteração de agenda" "" "Codigo"
        recoveryController -> restoreBundleUseCase "aciona" "" "Codigo"
        restoreBundleUseCase -> backupGateway "Solicita recuperação" "" "Codigo"
        httpBackupGateway -> backupGateway "implementa" "" "Realizacao"
        httpBackupGateway -> backupController "Envia solicitação HTTP" "HTTPS / JSON" "Codigo"
        backupController -> recoverBundleUseCase "aciona" "" "Codigo"
        backupCron -> createBundleUseCase "aciona periodicamente" "" "Codigo"
        createBundleUseCase -> recordsStore "Lê registros" "" "Codigo"
        createBundleUseCase -> attachmentStore "Lê anexos" "" "Codigo"
        createBundleUseCase -> bundleStore "Grava bundle" "" "Codigo"
        recoverBundleUseCase -> bundleStore "Recupera bundle" "" "Codigo"
        recoverBundleUseCase -> recordsStore "Restaura registros" "" "Codigo"
        recoverBundleUseCase -> attachmentStore "Restaura anexos" "" "Codigo"
        sqlBackupRecords -> recordsStore "implementa" "" "Realizacao"
        s3BackupAttachments -> attachmentStore "implementa" "" "Realizacao"
        s3BundleStore -> bundleStore "implementa" "" "Realizacao"
        notificationDispatcher -> dispatchDueNoticeUseCase "aciona" "" "Codigo"
        dispatchDueNoticeUseCase -> deliveryRepository "busca vencidas e atualiza" "" "Codigo"
        dispatchDueNoticeUseCase -> notificationDelivery "revalida" "" "Codigo"
        dispatchDueNoticeUseCase -> eligibilityReader "revalida origem, versão, estado e destino ativo" "" "Codigo"
        dispatchDueNoticeUseCase -> notificationProvider "envia aviso genérico" "" "Codigo"

        prismaDeliveryRepository -> deliveryRepository "implementa" "" "Realizacao"
        prismaEligibilityReader -> eligibilityReader "implementa" "" "Realizacao"
        httpNotificationProvider -> notificationProvider "implementa" "" "Realizacao"

     
        titular -> sis "Registra e consulta seu histórico pessoal"
        sis -> provedor "Solicita a entrega de aviso genérico"
        sis -> armazenamentoExterno "Armazena e recupera anexos"
        sis -> armazenamentoBackup "Armazena e recupera cópias de segurança"
        entregaTitular = provedor -> titular "Entrega o aviso no dispositivo"


        titular -> sis.app "Registra e consulta seu histórico pessoal"
        sis.app -> sis.core "Envia comandos e consultas autenticados" "HTTPS / JSON"
        sis.app -> armazenamentoExterno.objetos "Envia e baixa anexos por URL temporária" "HTTPS"
        sis.core -> sis.db "Lê e grava registros, sessões e lembretes" "SQL"
        sis.core -> sis.worker "Comunica alterações e solicita atualização dos lembretes" "HTTP / JSON"
        sis.core -> armazenamentoExterno.objetos "Emite URLs temporárias e inspeciona anexos" "HTTPS / S3"
        sis.worker -> sis.db "Lê e grava agendamentos e tentativas" "SQL"
        sis.worker -> provedor "Solicita a entrega de aviso genérico" "HTTPS"
        provedor -> sis.app "Entrega o aviso genérico no dispositivo" "Push" "Inferido"
        sis.core -> sis.backup "Solicita a recuperação do bundle do titular" "HTTPS / JSON"
        sis.backup -> sis.db "Copia e restaura registros por usuário" "SQL"
        sis.backup -> armazenamentoExterno.objetos "Copia e restaura versões dos anexos" "HTTPS / S3"
        sis.backup -> armazenamentoBackup.repoBackup "Grava e recupera bundles cifrados por usuário" "HTTPS / S3"


        sis.app -> sis.core.entrada "Envia comandos e consultas com a sessão" "HTTPS / JSON"

        sis.core.entrada -> sis.core.conta "Valida sessões nas rotas protegidas; encaminha recuperação e revogação"
        sis.core.entrada -> sis.core.recuperacao "Encaminha solicitação de recuperação autenticada"
        sis.core.recuperacao -> sis.backup "Solicita recuperação do bundle do titular" "HTTPS / JSON"
        sis.core.entrada -> sis.core.historico "Encaminha comando e titular autenticado"
        sis.core.entrada -> sis.core.lembretes "Gerencia lembretes genéricos"
        sis.core.entrada -> sis.core.indicadores "Registra e lista medições"
        sis.core.entrada -> sis.core.linhaTempo "Consulta a linha do tempo"

        sis.core.historico -> sis.core.lembretes "Solicita agendamento, atualização ou cancelamento de lembretes"
        sis.core.conta -> sis.db "Lê e grava sessões e auditoria" "SQL"
        sis.core.historico -> sis.db "Lê e grava registros" "SQL"
        sis.core.indicadores -> sis.db "Lê e grava medições" "SQL"
        sis.core.linhaTempo -> sis.db "Consulta dados confirmados" "SQL"
        sis.core.lembretes -> sis.db "Lê e grava lembretes genéricos" "SQL"
        sis.core.lembretes -> sis.core.comunicacaoWorker "Solicita atualização de lembretes"
        sis.core.comunicacaoWorker -> sis.worker "Envia solicitações de atualização" "HTTP / JSON"
        sis.core -> sis.worker.entrada "Envia solicitações de atualização" "HTTP / JSON"
        sis.core.historico -> sis.core.anexosAdapter "Solicita acesso temporário e verificação do anexo"

        sis.core.anexosAdapter -> armazenamentoExterno.objetos "Emite URLs temporárias e inspeciona arquivos privados" "HTTPS / S3"

        sis.worker.entrada -> sis.worker.agendador "Encaminha solicitações de atualização"
        sis.worker.agendador -> sis.db "Lê e grava agendamentos" "SQL"
        sis.worker.disparador -> sis.db "Consulta agendamentos e registra tentativas" "SQL"
        sis.worker.disparador -> sis.worker.adaptNotif "Solicita entrega elegível"
        sis.worker.adaptNotif -> provedor "Envia aviso genérico com chave de idempotência" "HTTPS"

        sis.core -> sis.backup.entrada "Solicita recuperação do bundle do titular" "HTTPS / JSON"
        sis.backup.entrada -> sis.backup.gerenciador "Solicita restauração de bundle"
        sis.backup.agendador -> sis.backup.gerenciador "Inicia geração periódica de bundles"
        sis.backup.gerenciador -> sis.db "Lê e restaura registros" "SQL"
        sis.backup.gerenciador -> armazenamentoExterno.objetos "Lê e restaura anexos" "HTTPS / S3"
        sis.backup.gerenciador -> armazenamentoBackup.repoBackup "Grava e recupera bundles cifrados" "HTTPS / S3"
    }

    views {

        properties {
        "structurizr.description" "false"
        "structurizr.metadata" "false"
        }

        systemContext sis "C1-Contexto" "Contexto do sistema" {
            title "Contexto"
            include *
        }


        container sis "C2-Containers" "Containers do sistema" {
            title "Containers"
            include *
            include armazenamentoExterno.objetos armazenamentoBackup.repoBackup
            exclude entregaTitular
        }

     
        component sis.core "C3-Core-Visao-Geral" "Componentes da Core API" {
            title "Componentes da Core API"
            include sis.app sis.core.entrada sis.core.conta sis.core.recuperacao sis.core.historico sis.core.lembretes sis.core.indicadores sis.core.linhaTempo sis.core.comunicacaoWorker sis.core.anexosAdapter sis.db sis.worker sis.backup armazenamentoExterno.objetos armazenamentoBackup.repoBackup
        }

        component sis.worker "C3-Worker" "Componentes do processador de lembretes" {
            title "Componentes do Reminder Worker"
            include sis.core sis.worker.entrada sis.worker.agendador sis.worker.disparador sis.worker.adaptNotif sis.db provedor
        }

        component sis.backup "C3-Backup" "Componentes do serviço de backup e restauração" {
            title "Componentes do serviço de backup e restauração"
            include sis.core sis.backup.entrada sis.backup.agendador sis.backup.gerenciador sis.db armazenamentoExterno.objetos armazenamentoBackup.repoBackup
        }

        custom "C4-Eventos-Aviso" "Código — Worker de lembretes" "Entrada HTTP, agendamento e disparo de notificações" {
            include workerController reviseOccurrencesHandler reviseOccurrencesUseCase doseSchedule scheduleSourceReader  prismaScheduleSourceReader    notificationDispatcher dispatchDueNoticeUseCase notificationDelivery deliveryRepository eligibilityReader notificationProvider prismaDeliveryRepository prismaEligibilityReader httpNotificationProvider
        }

        custom "C4-Backup" "Código — Serviço de backup e restauração" "Geração periódica e recuperação de bundles por usuário" {
            include backupController backupCron createBundleUseCase recoverBundleUseCase recordsStore attachmentStore bundleStore sqlBackupRecords s3BackupAttachments s3BundleStore
        }

        custom "C4-Lembrete-Dose" "Código — Lembretes genéricos e comunicação com o worker" "Criação, alteração e cancelamento de lembretes genéricos por eventos HTTP" {
            include remindersController scheduleReminderUseCase rescheduleReminderUseCase cancelReminderUseCase reminder reminderRepository prismaReminderRepository reminderChangedEvent workerGateway httpWorkerGateway workerExternal
        }

        styles {
            element "Element" {
                fontSize 22
            }
            element "Person" {
                shape Person
                background #08427b
                color #ffffff
            }
            element "Software System" {
                background #1168bd
                color #ffffff
            }
            element "External" {
                background #999999
                color #ffffff
            }
            element "Container" {
                background #438dd5
                color #ffffff
            }
            element "Mobile" {
                shape MobileDevicePortrait
            }
            element "Database" {
                shape Cylinder
            }
            element "Storage" {
                shape Folder
            }
            element "Component" {
                background #85bbf0
                color #000000
            }
            element "Inferido" {
                border dashed
            }
            element "Codigo" {
                shape RoundedBox
                background #f4f8fc
                color #1e3a5f
                stroke #3c5a78
                fontSize 18
            }
            element "Porta" {
                background #e8f1e4
                stroke #4f7a3a
            }
            element "Evento" {
                background #fff4dd
                stroke #b07d1a
            }
            element "Corrigido" {
                border dashed
                strokeWidth 3
            }
            relationship "Codigo" {
                style solid
            }
            relationship "Realizacao" {
                style dotted
                color #4f7a3a
            }
            relationship "Relationship" {
                style dashed
            }
            relationship "Assincrono" {
                style dotted
                thickness 3
            }
            relationship "Inferido" {
                color #999999
            }
        }
    }
}
