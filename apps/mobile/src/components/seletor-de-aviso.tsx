import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, Text, View } from 'react-native';

import { Chip } from '@/components/ui';
import { cores, tipo } from '@/constants/tema';
import { descreverAntecedencia, jaPassou } from '@/lib/datas';

export const OPCOES_DE_AVISO: { rotulo: string; minutos: number | null }[] = [
  { rotulo: 'Sem aviso', minutos: null },
  { rotulo: '1 hora antes', minutos: 60 },
  { rotulo: '1 dia antes', minutos: 24 * 60 },
  { rotulo: '1 semana antes', minutos: 7 * 24 * 60 },
];

/** Uma antecedência só vale se o aviso ainda cair no futuro (a API recusa o resto). */
export function avisoValido(dataHora: string | null, minutos: number | null): boolean {
  if (minutos === null) return true;
  if (!dataHora) return false;
  return new Date(dataHora).getTime() - minutos * 60_000 > Date.now();
}

/** O que de fato vai para a API: uma escolha que deixou de valer vira "Sem aviso". */
export function avisoEfetivo(dataHora: string | null, minutos: number | null): number | null {
  return avisoValido(dataHora, minutos) ? minutos : null;
}

/**
 * Escolha do aviso no celular. Consulta passada fica sem aviso, e opções que
 * cairiam no passado aparecem desabilitadas, em vez de o titular só
 * descobrir pelo erro. A antecedência que a consulta já tem, se não estiver
 * entre as opções, aparece como opção própria, para não sumir ao editar.
 */
export function SeletorDeAviso({
  dataHora,
  valor,
  aoMudar,
  antecedenciaAtual = null,
}: {
  dataHora: string | null;
  valor: number | null;
  aoMudar: (minutos: number | null) => void;
  antecedenciaAtual?: number | null;
}) {
  const efetivo = avisoEfetivo(dataHora, valor);
  const passada = dataHora !== null && jaPassou(dataHora);
  const opcoes =
    antecedenciaAtual !== null &&
    !OPCOES_DE_AVISO.some((opcao) => opcao.minutos === antecedenciaAtual)
      ? [
          ...OPCOES_DE_AVISO,
          { rotulo: descreverAntecedencia(antecedenciaAtual), minutos: antecedenciaAtual },
        ]
      : OPCOES_DE_AVISO;

  return (
    <View style={estilos.grupo}>
      <View style={estilos.cabecalho}>
        <Ionicons name="notifications-outline" size={18} color={cores.tinta} />
        <Text style={[tipo.rotulo, { color: cores.tinta }]}>Aviso no celular</Text>
      </View>
      <View style={estilos.opcoes}>
        {opcoes.map((opcao) => (
          <Chip
            key={opcao.rotulo}
            rotulo={opcao.rotulo}
            escolhido={efetivo === opcao.minutos}
            desabilitado={!avisoValido(dataHora, opcao.minutos)}
            onPress={() => aoMudar(opcao.minutos)}
          />
        ))}
      </View>
      <Text style={[tipo.apoio, { color: cores.suave }]}>
        {passada
          ? 'Consulta no passado: fica registrada no histórico, sem aviso.'
          : dataHora
            ? 'O aviso chega neste aparelho no horário escolhido.'
            : 'Preencha data e hora para escolher o aviso.'}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 10 },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  opcoes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
