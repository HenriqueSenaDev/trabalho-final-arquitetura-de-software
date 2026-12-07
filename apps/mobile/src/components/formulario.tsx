import { ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Botao, Campo, FaixaDeErro } from '@/components/ui';
import { cores, espaco, raio, tipo } from '@/constants/tema';
import { formatarDataLonga, instante, mascararData, mascararHora, paraCampos } from '@/lib/datas';

/**
 * Moldura comum dos formulários do app: rolagem que respeita o teclado, a
 * mensagem da API no fim e o botão de enviar. As regras continuam na API.
 */
export function TelaDeFormulario({
  children,
  erro,
  rotuloDoBotao,
  ocupado,
  aoEnviar,
}: {
  children: ReactNode;
  erro: string;
  rotuloDoBotao: string;
  ocupado: boolean;
  aoEnviar: () => void;
}) {
  const margens = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView
        contentContainerStyle={[estilos.tela, { paddingBottom: margens.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
      >
        {children}
        <View style={{ gap: 12, marginTop: 4 }}>
          <FaixaDeErro mensagem={erro} />
          <Botao titulo={rotuloDoBotao} onPress={aoEnviar} ocupado={ocupado} />
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function Secao({ titulo, children }: { titulo?: string; children: ReactNode }) {
  return (
    <View style={estilos.secao}>
      {titulo ? <Text style={[tipo.corpoForte, { color: cores.tinta }]}>{titulo}</Text> : null}
      {children}
    </View>
  );
}

export interface ValorDoInstante {
  data: string;
  hora: string;
}

export const instanteVazio: ValorDoInstante = { data: '', hora: '' };

export function instanteDosCampos(iso: string | null | undefined): ValorDoInstante {
  return iso ? paraCampos(iso) : instanteVazio;
}

/** Data (DD/MM/AAAA) e hora (HH:MM) lado a lado, com a prévia por extenso. */
export function CampoDeInstante({
  rotulo = 'Data',
  valor,
  aoMudar,
  erro,
}: {
  rotulo?: string;
  valor: ValorDoInstante;
  aoMudar: (valor: ValorDoInstante) => void;
  erro?: string;
}) {
  const iso = instante(valor.data, valor.hora);
  const completo = valor.data.length === 10 && valor.hora.length === 5;
  const texto = erro ?? (iso ? `${formatarDataLonga(iso)}, às ${valor.hora}` : completo ? 'Essa data ou hora não existe.' : 'Ex.: 10/03/2027 às 14:30');
  return (
    <View style={{ gap: 8 }}>
      <View style={estilos.duasColunas}>
        <View style={{ flex: 3 }}>
          <Campo
            rotulo={rotulo}
            icone="calendar-outline"
            placeholder="DD/MM/AAAA"
            keyboardType="number-pad"
            maxLength={10}
            value={valor.data}
            onChangeText={(data) => aoMudar({ ...valor, data: mascararData(data) })}
          />
        </View>
        <View style={{ flex: 2 }}>
          <Campo
            rotulo="Hora"
            icone="time-outline"
            placeholder="HH:MM"
            keyboardType="number-pad"
            maxLength={5}
            value={valor.hora}
            onChangeText={(hora) => aoMudar({ ...valor, hora: mascararHora(hora) })}
          />
        </View>
      </View>
      <Text style={[tipo.apoio, { color: erro || (completo && !iso) ? cores.perigo : iso ? cores.primaria : cores.suave }]}>
        {texto}
      </Text>
    </View>
  );
}

/** Cartão branco com linhas de informação, como no detalhe da consulta. */
export function Cartao({ children }: { children: ReactNode }) {
  return <View style={estilos.cartao}>{children}</View>;
}

const estilos = StyleSheet.create({
  tela: {
    padding: espaco.tela,
    gap: 28,
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  secao: { gap: 12 },
  duasColunas: { flexDirection: 'row', gap: 12 },
  cartao: { backgroundColor: cores.superficie, borderRadius: raio.cartao, overflow: 'hidden' },
});
