/** Só dígitos; as barras entram sozinhas: 05122026 → 05/12/2026. */
export function mascararData(texto: string): string {
  const digitos = texto.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

/** Só dígitos; os dois-pontos entram sozinhos: 1430 → 14:30. */
export function mascararHora(texto: string): string {
  const digitos = texto.replace(/\D/g, '').slice(0, 4);
  if (digitos.length <= 2) return digitos;
  return `${digitos.slice(0, 2)}:${digitos.slice(2)}`;
}

/** DD/MM/AAAA + HH:MM no fuso do aparelho → ISO em UTC. Recusa datas que não existem (31/02, 25:00). */
export function instante(data: string, hora: string): string | null {
  const d = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(data);
  const h = /^(\d{2}):(\d{2})$/.exec(hora);
  if (!d || !h) return null;

  const [dia, mes, ano, horas, minutos] = [d[1], d[2], d[3], h[1], h[2]].map(Number);
  const valor = new Date(ano, mes - 1, dia, horas, minutos);
  const existe =
    valor.getFullYear() === ano &&
    valor.getMonth() === mes - 1 &&
    valor.getDate() === dia &&
    valor.getHours() === horas &&
    valor.getMinutes() === minutos;
  return existe ? valor.toISOString() : null;
}

/** ISO → campos do formulário no fuso do aparelho. */
export function paraCampos(iso: string): { data: string; hora: string } {
  const valor = new Date(iso);
  return {
    data: `${doisDigitos(valor.getDate())}/${doisDigitos(valor.getMonth() + 1)}/${valor.getFullYear()}`,
    hora: `${doisDigitos(valor.getHours())}:${doisDigitos(valor.getMinutes())}`,
  };
}

/** 10 de mar. de 2027, 13:00 */
export function formatarDataHora(iso: string): string {
  return new Date(iso).toLocaleString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** "hoje às 13:00", "amanhã às 13:00", "em 8 de dezembro às 13:00" (com o ano, se for outro). */
export function diaEHora(iso: string, agora = new Date()): string {
  const valor = new Date(iso);
  const dias = diasEntre(agora, valor);
  const dia =
    dias === 0
      ? 'hoje'
      : dias === 1
        ? 'amanhã'
        : `em ${valor.toLocaleDateString('pt-BR', {
            day: 'numeric',
            month: 'long',
            ...(valor.getFullYear() === agora.getFullYear() ? {} : { year: 'numeric' }),
          })}`;
  return `${dia} às ${formatarHora(iso)}`;
}

/** 13:00 */
export function formatarHora(iso: string): string {
  const valor = new Date(iso);
  return `${doisDigitos(valor.getHours())}:${doisDigitos(valor.getMinutes())}`;
}

/** Terça-feira, 10 de março (com o ano quando não é o ano corrente). */
export function formatarDataLonga(iso: string, agora = new Date()): string {
  const valor = new Date(iso);
  const texto = valor.toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(valor.getFullYear() === agora.getFullYear() ? {} : { year: 'numeric' }),
  });
  return maiuscula(texto);
}

/** "10" */
export function diaDoMes(iso: string): string {
  return doisDigitos(new Date(iso).getDate());
}

/** "mar" (sem o ponto da abreviação). */
export function mesCurto(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
}

/** "ter" */
export function diaDaSemanaCurto(iso: string): string {
  return new Date(iso).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
}

/** Chave AAAA-MM no fuso do aparelho, para agrupar por mês. */
export function chaveDoMes(iso: string): string {
  const valor = new Date(iso);
  return `${valor.getFullYear()}-${doisDigitos(valor.getMonth() + 1)}`;
}

/** 2026-12 → Dezembro de 2026 */
export function nomeDoMes(chave: string): string {
  const [ano, numero] = chave.split('-').map(Number);
  return maiuscula(
    new Date(ano, numero - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }),
  );
}

/** O instante já chegou? Consulta passada não tem aviso. */
export function jaPassou(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

export function mesmoDia(a: string | Date, b: string | Date): boolean {
  const x = new Date(a);
  const y = new Date(b);
  return (
    x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate()
  );
}

/** Distância em dias de calendário (não em horas): amanhã às 8h já é "amanhã". */
function diasEntre(de: Date, ate: Date): number {
  const inicio = new Date(de.getFullYear(), de.getMonth(), de.getDate()).getTime();
  const fim = new Date(ate.getFullYear(), ate.getMonth(), ate.getDate()).getTime();
  return Math.round((fim - inicio) / 86_400_000);
}

/** Hoje, Amanhã, Em 3 dias, Em 2 semanas, Há 1 mês… */
export function quando(iso: string, agora = new Date()): string {
  const dias = diasEntre(agora, new Date(iso));
  if (dias === 0) return 'Hoje';
  if (dias === 1) return 'Amanhã';
  if (dias === -1) return 'Ontem';

  const distancia = Math.abs(dias);
  let texto: string;
  if (distancia < 14) texto = `${distancia} dias`;
  else if (distancia < 60) texto = plural(Math.round(distancia / 7), 'semana', 'semanas');
  else if (distancia < 365) texto = plural(Math.round(distancia / 30), 'mês', 'meses');
  else texto = plural(Math.round(distancia / 365), 'ano', 'anos');
  return dias > 0 ? `Em ${texto}` : `Há ${texto}`;
}

/** 60 → 1 hora antes; 1440 → 1 dia antes; 90 → 90 minutos antes. */
export function descreverAntecedencia(minutos: number): string {
  if (minutos % 10_080 === 0) return `${plural(minutos / 10_080, 'semana', 'semanas')} antes`;
  if (minutos % 1_440 === 0) return `${plural(minutos / 1_440, 'dia', 'dias')} antes`;
  if (minutos % 60 === 0) return `${plural(minutos / 60, 'hora', 'horas')} antes`;
  return `${plural(minutos, 'minuto', 'minutos')} antes`;
}

/**
 * UUID v4 gerado no aparelho para o registro da consulta: repetir o envio
 * (por exemplo, depois de perder a resposta) não duplica. Não é segredo, então
 * o fallback com Math.random basta onde não há crypto.randomUUID.
 */
export function novoIdentificador(): string {
  const nativo = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto?.randomUUID;
  if (nativo) return nativo.call((globalThis as { crypto?: object }).crypto);
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (caractere) => {
    const aleatorio = (Math.random() * 16) | 0;
    return (caractere === 'x' ? aleatorio : (aleatorio & 0x3) | 0x8).toString(16);
  });
}

function doisDigitos(numero: number): string {
  return String(numero).padStart(2, '0');
}

function plural(quantidade: number, singular: string, varios: string): string {
  return `${quantidade} ${quantidade === 1 ? singular : varios}`;
}

function maiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}
