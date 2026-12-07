import { Platform, TextStyle } from 'react-native';

/**
 * Tokens visuais do aplicativo. Verde-cirúrgico como cor de ação, fundo
 * sálvia bem claro e uma cor por tipo de acontecimento, usada na linha do
 * tempo e nas etiquetas.
 */
export const cores = {
  fundo: '#EDF2F0',
  superficie: '#FFFFFF',
  superficieSuave: '#F5F8F7',
  tinta: '#0F2A2E',
  suave: '#587073',
  linha: '#D3DFDB',
  trilho: '#BFD0CB',

  primaria: '#0B6E69',
  primariaProfunda: '#073F3C',
  primariaClara: '#DDEFEC',
  sobrePrimaria: '#FFFFFF',

  /** Sino do aviso: aparece sobre o verde profundo. */
  aviso: '#F4B740',
  /** O mesmo âmbar, escuro o bastante para ícone sobre fundo claro. */
  avisoEscuro: '#8A5A00',
  perigo: '#B42318',
  perigoClaro: '#FBE9E7',
  sucesso: '#1F7A4D',
} as const;

/** Tipos de acontecimento da linha do tempo, como a Core API devolve (em português no app). */
export type TipoDeRegistro =
  | 'CONSULTA'
  | 'RETORNO'
  | 'EXAME'
  | 'INICIO_TRATAMENTO'
  | 'FIM_TRATAMENTO'
  | 'MEDICAO';

export const tiposDeRegistro: Record<TipoDeRegistro, { nome: string; cor: string }> = {
  CONSULTA: { nome: 'Consulta', cor: '#0B6E69' },
  RETORNO: { nome: 'Retorno', cor: '#5458D0' },
  EXAME: { nome: 'Exame', cor: '#B4436C' },
  INICIO_TRATAMENTO: { nome: 'Início do tratamento', cor: '#2470B0' },
  FIM_TRATAMENTO: { nome: 'Fim do tratamento', cor: '#2470B0' },
  MEDICAO: { nome: 'Medição', cor: '#A86400' },
};

/** Filtros da linha do tempo: tratamento junta início e fim. */
export const filtrosDaLinha: { rotulo: string; tipos: TipoDeRegistro[]; cor: string }[] = [
  { rotulo: 'Consultas', tipos: ['CONSULTA'], cor: tiposDeRegistro.CONSULTA.cor },
  { rotulo: 'Retornos', tipos: ['RETORNO'], cor: tiposDeRegistro.RETORNO.cor },
  { rotulo: 'Exames', tipos: ['EXAME'], cor: tiposDeRegistro.EXAME.cor },
  { rotulo: 'Tratamentos', tipos: ['INICIO_TRATAMENTO', 'FIM_TRATAMENTO'], cor: tiposDeRegistro.INICIO_TRATAMENTO.cor },
  { rotulo: 'Medições', tipos: ['MEDICAO'], cor: tiposDeRegistro.MEDICAO.cor },
];

/** Cor com transparência (#RRGGBB + alfa em hexadecimal). */
export function translucida(cor: string, alfa: number): string {
  const valor = Math.round(Math.min(Math.max(alfa, 0), 1) * 255);
  return `${cor}${valor.toString(16).padStart(2, '0')}`;
}

/**
 * Atkinson Hyperlegible Next: desenhada pelo Braille Institute para leitura
 * com baixa visão. Distingue bem 0/O, 1/l/I e dígitos parecidos, o que
 * importa num app de datas, horas e medições usado por gente de todas as
 * idades. No Android o peso vem da família, não de `fontWeight`.
 */
export const fontes = {
  regular: 'AtkinsonNext-Regular',
  media: 'AtkinsonNext-Medium',
  negrito: 'AtkinsonNext-Bold',
  extra: 'AtkinsonNext-ExtraBold',
} as const;

export const arquivosDeFonte = {
  [fontes.regular]: require('../../assets/fonts/AtkinsonHyperlegibleNext_400Regular.ttf'),
  [fontes.media]: require('../../assets/fonts/AtkinsonHyperlegibleNext_500Medium.ttf'),
  [fontes.negrito]: require('../../assets/fonts/AtkinsonHyperlegibleNext_700Bold.ttf'),
  [fontes.extra]: require('../../assets/fonts/AtkinsonHyperlegibleNext_800ExtraBold.ttf'),
};

export const tipo = {
  destaque: { fontFamily: fontes.extra, fontSize: 32, lineHeight: 38, letterSpacing: -0.6 },
  titulo1: { fontFamily: fontes.negrito, fontSize: 26, lineHeight: 32, letterSpacing: -0.3 },
  titulo2: { fontFamily: fontes.negrito, fontSize: 20, lineHeight: 26, letterSpacing: -0.2 },
  titulo3: { fontFamily: fontes.negrito, fontSize: 17, lineHeight: 22 },
  corpo: { fontFamily: fontes.regular, fontSize: 16, lineHeight: 23 },
  corpoForte: { fontFamily: fontes.media, fontSize: 16, lineHeight: 23 },
  apoio: { fontFamily: fontes.regular, fontSize: 14, lineHeight: 20 },
  legenda: { fontFamily: fontes.media, fontSize: 13, lineHeight: 18 },
  rotulo: { fontFamily: fontes.negrito, fontSize: 14, lineHeight: 18 },
} satisfies Record<string, TextStyle>;

export const raio = { campo: 12, cartao: 16, folha: 28, pilula: 999 } as const;

export const espaco = { tela: 20 } as const;

/**
 * Na web, tira o anel de foco do navegador de dentro dos campos: a moldura
 * do campo já muda de cor no foco. `outlineStyle: 'none'` existe no
 * react-native-web, mas não nos tipos do React Native.
 */
export const semContornoNaWeb: TextStyle =
  Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as TextStyle) : {};
