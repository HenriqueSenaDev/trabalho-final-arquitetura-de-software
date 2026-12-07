import { TipoDeRegistro } from '@/constants/tema';

import { ItemDaLinhaDoTempo, PaginaLinhaDoTempo } from './api';
import { chaveDoMes } from './datas';

export interface RegistroDaLinha extends ItemDaLinhaDoTempo {
  /** Única na linha: a consulta e o retorno dela têm a mesma origem. */
  chave: string;
}

export interface LinhaMontada {
  /** Do mais distante para o mais próximo de hoje: o eixo é contínuo. */
  proximos: RegistroDaLinha[];
  /** Do mais recente para o mais antigo, agrupados por mês. */
  meses: { mes: string; itens: RegistroDaLinha[] }[];
}

/** Tela que cada tipo de registro abre: consulta e retorno, exame, tratamento ou a evolução das medições. */
export type DestinoDoRegistro = 'consulta' | 'exame' | 'tratamento' | 'medicoes';

export function destinoDoRegistro(tipo: TipoDeRegistro): DestinoDoRegistro {
  switch (tipo) {
    case 'CONSULTA':
    case 'RETORNO':
      return 'consulta';
    case 'EXAME':
      return 'exame';
    case 'INICIO_TRATAMENTO':
    case 'FIM_TRATAMENTO':
      return 'tratamento';
    case 'MEDICAO':
      return 'medicoes';
  }
}

/** Monta o eixo da linha do tempo a partir das páginas carregadas e aplica o filtro de tipos. */
export function montarLinha(
  pagina: PaginaLinhaDoTempo,
  tipos: TipoDeRegistro[] | null,
  agora = new Date(),
): LinhaMontada {
  const todos = [...pagina.proximos, ...pagina.passados.flatMap((grupo) => grupo.itens)]
    .filter((item) => !tipos || tipos.includes(item.tipo))
    .map((item) => ({ ...item, chave: `${item.tipo}-${item.id}` }));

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
