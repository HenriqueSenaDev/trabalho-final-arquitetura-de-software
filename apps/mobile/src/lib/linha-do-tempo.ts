import { TipoDeRegistro } from '@/constants/tema';

import { ItemDaLinhaDoTempo, PaginaLinhaDoTempo } from './api';
import { chaveDoMes } from './datas';

export interface RegistroDaLinha {
  chave: string;
  tipo: TipoDeRegistro;
  id: string;
  data: string;
  titulo: string;
  detalhe: string | null;
  /**
   * Registro ilustrativo, montado no aparelho: exames, vacinas e medições
   * ainda não fazem parte do fluxo principal da API.
   */
  exemplo: boolean;
}

export interface LinhaMontada {
  /** Do mais distante para o mais próximo de hoje: o eixo é contínuo. */
  proximos: RegistroDaLinha[];
  /** Do mais recente para o mais antigo, agrupados por mês. */
  meses: { mes: string; itens: RegistroDaLinha[] }[];
}

export function doServidor(item: ItemDaLinhaDoTempo): RegistroDaLinha {
  return { ...item, chave: `${item.tipo}-${item.id}`, exemplo: false };
}

/**
 * Junta o que veio da API com os registros de exemplo e aplica o filtro.
 * Enquanto houver passado para carregar, só entram exemplos mais recentes
 * que o último item real, para a ordem não mudar quando a página seguinte
 * chegar.
 */
export function montarLinha(
  pagina: PaginaLinhaDoTempo,
  exemplos: RegistroDaLinha[],
  tipos: TipoDeRegistro[] | null,
  agora = new Date(),
): LinhaMontada {
  const passadosReais = pagina.passados.flatMap((grupo) => grupo.itens).map(doServidor);
  const limite = pagina.cursor ? passadosReais.at(-1)?.data : undefined;
  const exemplosVisiveis = exemplos.filter(
    (item) => !limite || new Date(item.data).getTime() >= new Date(limite).getTime(),
  );
  const todos = [...pagina.proximos.map(doServidor), ...passadosReais, ...exemplosVisiveis].filter(
    (item) => !tipos || tipos.includes(item.tipo),
  );

  const momento = agora.getTime();
  const decrescente = (a: RegistroDaLinha, b: RegistroDaLinha) =>
    new Date(b.data).getTime() - new Date(a.data).getTime();

  const proximos = todos.filter((item) => new Date(item.data).getTime() > momento).sort(decrescente);
  const passados = todos.filter((item) => new Date(item.data).getTime() <= momento).sort(decrescente);

  const meses: LinhaMontada['meses'] = [];
  for (const item of passados) {
    const mes = chaveDoMes(item.data);
    const ultimo = meses.at(-1);
    if (ultimo?.mes === mes) ultimo.itens.push(item);
    else meses.push({ mes, itens: [item] });
  }
  return { proximos, meses };
}

/** Páginas seguintes continuam o passado; um mês pode atravessar duas páginas. */
export function juntarPaginas(
  anterior: PaginaLinhaDoTempo,
  nova: PaginaLinhaDoTempo,
): PaginaLinhaDoTempo {
  const passados = anterior.passados.map((grupo) => ({ ...grupo, itens: [...grupo.itens] }));
  for (const grupo of nova.passados) {
    const ultimo = passados.at(-1);
    if (ultimo?.mes === grupo.mes) ultimo.itens.push(...grupo.itens);
    else passados.push({ ...grupo, itens: [...grupo.itens] });
  }
  return { proximos: anterior.proximos, passados, cursor: nova.cursor };
}

/**
 * Exames, vacinas e medições de exemplo, com datas relativas a hoje para a
 * linha do tempo parecer viva em qualquer dia de apresentação. Quando esses
 * módulos existirem na API, este arquivo sai.
 */
export function registrosDeExemplo(agora = new Date()): RegistroDaLinha[] {
  const em = (dias: number, hora: number, minuto = 0) => {
    const data = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate() + dias, hora, minuto);
    return data.toISOString();
  };
  const exemplo = (
    id: string,
    tipo: TipoDeRegistro,
    data: string,
    titulo: string,
    detalhe: string,
  ): RegistroDaLinha => ({ chave: `exemplo-${id}`, id, tipo, data, titulo, detalhe, exemplo: true });

  return [
    exemplo('vacina-hepatite', 'VACINA', em(41, 9), 'Hepatite B, 3ª dose', 'Unidade básica de saúde'),
    exemplo('exame-ultrassom', 'EXAME', em(12, 10, 30), 'Ultrassom de abdome', 'Clínica de imagem'),
    exemplo('medicao-pressao', 'MEDICAO', em(-2, 8), 'Pressão arterial', '12 por 8 (120/80 mmHg)'),
    exemplo('exame-hemograma', 'EXAME', em(-9, 7, 30), 'Hemograma completo', 'Laboratório'),
    exemplo('medicao-glicemia', 'MEDICAO', em(-17, 7), 'Glicemia em jejum', '92 mg/dL'),
    exemplo('medicao-peso', 'MEDICAO', em(-31, 8), 'Peso', '68,4 kg'),
    exemplo('vacina-gripe', 'VACINA', em(-38, 14), 'Influenza, dose anual', 'Unidade básica de saúde'),
    exemplo('exame-colesterol', 'EXAME', em(-72, 7, 30), 'Colesterol total e frações', 'Laboratório'),
  ];
}
