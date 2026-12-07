import Ionicons from '@expo/vector-icons/Ionicons';
import { ComponentProps, ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  StyleProp,
  StyleSheet,
  Text,
  TextInput,
  TextInputProps,
  View,
  ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  cores,
  raio,
  semContornoNaWeb,
  tipo,
  TipoDeRegistro,
  tiposDeRegistro,
  translucida,
} from '@/constants/tema';

export type NomeDoIcone = ComponentProps<typeof Ionicons>['name'];

type Variante = 'primaria' | 'secundaria' | 'perigo' | 'texto';

export function Botao({
  titulo,
  onPress,
  variante = 'primaria',
  icone,
  ocupado = false,
  desabilitado = false,
  compacto = false,
  estilo,
}: {
  titulo: string;
  onPress: () => void;
  variante?: Variante;
  icone?: NomeDoIcone;
  ocupado?: boolean;
  desabilitado?: boolean;
  compacto?: boolean;
  estilo?: StyleProp<ViewStyle>;
}) {
  const aparencia = aparencias[variante];
  const inativo = ocupado || desabilitado;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={titulo}
      accessibilityState={{ disabled: inativo, busy: ocupado }}
      disabled={inativo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.botao,
        compacto && estilos.botaoCompacto,
        aparencia.fundo,
        pressed && { opacity: 0.8 },
        desabilitado && { opacity: 0.45 },
        estilo,
      ]}
    >
      {ocupado ? (
        <ActivityIndicator color={aparencia.cor} />
      ) : (
        <>
          {icone && <Ionicons name={icone} size={compacto ? 18 : 20} color={aparencia.cor} />}
          <Text style={[compacto ? tipo.rotulo : estilos.textoDoBotao, { color: aparencia.cor }]}>
            {titulo}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const aparencias: Record<Variante, { fundo: ViewStyle; cor: string }> = {
  primaria: { fundo: { backgroundColor: cores.primaria }, cor: cores.sobrePrimaria },
  secundaria: { fundo: { backgroundColor: cores.primariaClara }, cor: cores.primariaProfunda },
  perigo: { fundo: { backgroundColor: cores.perigoClaro }, cor: cores.perigo },
  texto: { fundo: { backgroundColor: 'transparent' }, cor: cores.primaria },
};

export function Campo({
  rotulo,
  dica,
  erro,
  icone,
  direita,
  style,
  ...props
}: TextInputProps & {
  rotulo: string;
  /** Texto de apoio abaixo do campo. */
  dica?: string | null;
  erro?: string | null;
  icone?: NomeDoIcone;
  direita?: ReactNode;
}) {
  const [focado, setFocado] = useState(false);
  return (
    <View style={estilos.campo}>
      <Text style={[tipo.rotulo, { color: cores.tinta }]}>{rotulo}</Text>
      <View
        style={[
          estilos.moldura,
          focado && { borderColor: cores.primaria },
          !!erro && { borderColor: cores.perigo },
        ]}
      >
        {icone && <Ionicons name={icone} size={20} color={cores.suave} />}
        <TextInput
          placeholderTextColor={translucida(cores.suave, 0.7)}
          {...props}
          onFocus={(evento) => {
            setFocado(true);
            props.onFocus?.(evento);
          }}
          onBlur={(evento) => {
            setFocado(false);
            props.onBlur?.(evento);
          }}
          style={[estilos.entrada, props.multiline && estilos.entradaLonga, style]}
        />
        {direita}
      </View>
      {erro ? (
        <Text style={[tipo.apoio, { color: cores.perigo }]}>{erro}</Text>
      ) : dica ? (
        <Text style={[tipo.apoio, { color: cores.suave }]}>{dica}</Text>
      ) : null}
    </View>
  );
}

export function Chip({
  rotulo,
  escolhido = false,
  onPress,
  cor = cores.primaria,
  ponto = false,
  desabilitado = false,
}: {
  rotulo: string;
  escolhido?: boolean;
  onPress: () => void;
  cor?: string;
  /** Mostra a bolinha da cor (filtros por tipo de registro). */
  ponto?: boolean;
  desabilitado?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: escolhido, disabled: desabilitado }}
      disabled={desabilitado}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.chip,
        escolhido
          ? { backgroundColor: cores.tinta, borderColor: cores.tinta }
          : { backgroundColor: cores.superficie },
        desabilitado && { opacity: 0.4 },
        pressed && { opacity: 0.8 },
      ]}
    >
      {ponto && (
        <View style={[estilos.pontoDoChip, { backgroundColor: escolhido ? cores.superficie : cor }]} />
      )}
      <Text style={[tipo.legenda, { color: escolhido ? cores.superficie : cores.tinta }]}>
        {rotulo}
      </Text>
    </Pressable>
  );
}

/** Tipo do registro: cor da linha do tempo + nome. */
export function Etiqueta({ tipo: qual, texto }: { tipo: TipoDeRegistro; texto?: string }) {
  const { nome, cor } = tiposDeRegistro[qual];
  return (
    <View style={[estilos.etiqueta, { backgroundColor: translucida(cor, 0.12) }]}>
      <View style={[estilos.pontoDaEtiqueta, { backgroundColor: cor }]} />
      <Text style={[tipo.legenda, { color: cor }]}>{texto ?? nome}</Text>
    </View>
  );
}

/** Falha que a tela não resolve sozinha, com a ação de tentar de novo. */
export function FaixaDeErro({
  mensagem,
  aoTentarDeNovo,
}: {
  mensagem: string;
  aoTentarDeNovo?: () => void;
}) {
  if (!mensagem) return null;
  return (
    <View style={estilos.faixa} accessibilityRole="alert">
      <Ionicons name="alert-circle" size={20} color={cores.perigo} />
      <Text style={[tipo.apoio, { color: cores.tinta, flex: 1 }]}>{mensagem}</Text>
      {aoTentarDeNovo && (
        <Pressable accessibilityRole="button" onPress={aoTentarDeNovo} hitSlop={8}>
          <Text style={[tipo.rotulo, { color: cores.perigo }]}>Tentar de novo</Text>
        </Pressable>
      )}
    </View>
  );
}

export function Vazio({
  icone,
  titulo,
  texto,
  acao,
}: {
  icone: NomeDoIcone;
  titulo: string;
  texto: string;
  acao?: ReactNode;
}) {
  return (
    <View style={estilos.vazio}>
      <View style={estilos.iconeDoVazio}>
        <Ionicons name={icone} size={26} color={cores.primaria} />
      </View>
      <Text style={[tipo.titulo3, { color: cores.tinta, textAlign: 'center' }]}>{titulo}</Text>
      <Text style={[tipo.apoio, { color: cores.suave, textAlign: 'center' }]}>{texto}</Text>
      {acao}
    </View>
  );
}

export function Carregando() {
  return (
    <View style={estilos.carregando}>
      <ActivityIndicator color={cores.primaria} size="large" />
    </View>
  );
}

/**
 * Folha que sobe do rodapé, para confirmações. Em vez de Alert, que não
 * existe na versão web usada nas apresentações.
 */
export function Folha({
  aberta,
  aoFechar,
  titulo,
  texto,
  children,
}: {
  aberta: boolean;
  aoFechar: () => void;
  titulo: string;
  texto?: string;
  children: ReactNode;
}) {
  const margens = useSafeAreaInsets();
  return (
    <Modal
      visible={aberta}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={aoFechar}
    >
      <View style={estilos.cortina}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Fechar"
          onPress={aoFechar}
        />
        <View style={[estilos.folha, { paddingBottom: Math.max(margens.bottom, 16) + 8 }]}>
          <View style={estilos.alca} />
          <Text style={[tipo.titulo2, { color: cores.tinta }]}>{titulo}</Text>
          {texto ? <Text style={[tipo.corpo, { color: cores.suave }]}>{texto}</Text> : null}
          <View style={{ gap: 10, marginTop: 8 }}>{children}</View>
        </View>
      </View>
    </Modal>
  );
}

const estilos = StyleSheet.create({
  botao: {
    minHeight: 52,
    borderRadius: raio.campo,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  botaoCompacto: { minHeight: 40, paddingHorizontal: 14, borderRadius: raio.pilula },
  textoDoBotao: { ...tipo.corpoForte, fontSize: 17 },
  campo: { gap: 8 },
  moldura: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: 52,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderColor: cores.linha,
    borderRadius: raio.campo,
    backgroundColor: cores.superficie,
  },
  entrada: {
    ...tipo.corpo,
    flex: 1,
    color: cores.tinta,
    paddingVertical: 12,
    ...semContornoNaWeb,
  },
  entradaLonga: { minHeight: 96, textAlignVertical: 'top' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: raio.pilula,
    borderWidth: 1,
    borderColor: cores.linha,
  },
  pontoDoChip: { width: 8, height: 8, borderRadius: 4 },
  etiqueta: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: raio.pilula,
  },
  pontoDaEtiqueta: { width: 7, height: 7, borderRadius: 4 },
  faixa: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: raio.campo,
    backgroundColor: cores.perigoClaro,
  },
  vazio: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  iconeDoVazio: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: cores.primariaClara,
    marginBottom: 4,
  },
  carregando: { paddingVertical: 48, alignItems: 'center' },
  cortina: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: translucida(cores.tinta, 0.45),
  },
  folha: {
    backgroundColor: cores.superficie,
    borderTopLeftRadius: raio.folha,
    borderTopRightRadius: raio.folha,
    paddingHorizontal: 24,
    paddingTop: 12,
    gap: 8,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  alca: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: cores.linha,
    marginBottom: 12,
  },
});
