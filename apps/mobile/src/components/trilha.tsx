import Ionicons from '@expo/vector-icons/Ionicons';
import { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cores, raio, tipo, tiposDeRegistro, translucida } from '@/constants/tema';
import { diaDoMes, formatarHora, mesCurto } from '@/lib/datas';
import { RegistroDaLinha } from '@/lib/linha-do-tempo';

const COLUNA_DA_DATA = 44;
const COLUNA_DO_TRILHO = 28;
const ALTURA_DO_NO = 26;

/**
 * Peças da linha do tempo: uma coluna com o dia, o trilho vertical com um nó
 * colorido por tipo de registro e o conteúdo à direita. As linhas se
 * empilham sem espaço entre si, então o trilho fica contínuo.
 */
function Trilho({
  inicio,
  fim,
  no,
}: {
  /** O trilho começa no nó (primeira linha) e termina nele (última). */
  inicio?: boolean;
  fim?: boolean;
  no?: ReactNode;
}) {
  return (
    <View style={estilos.colunaDoTrilho}>
      <View
        style={[
          estilos.linhaDoTrilho,
          inicio && { top: ALTURA_DO_NO },
          fim && { bottom: undefined, height: ALTURA_DO_NO },
        ]}
      />
      {no}
    </View>
  );
}

export function ItemDaTrilha({
  registro,
  mostrarData,
  inicio,
  fim,
  aoAbrir,
}: {
  registro: RegistroDaLinha;
  /** Só a primeira linha de cada dia mostra a data. */
  mostrarData: boolean;
  inicio?: boolean;
  fim?: boolean;
  aoAbrir?: (registro: RegistroDaLinha) => void;
}) {
  const { nome, cor } = tiposDeRegistro[registro.tipo];
  const abrivel = !registro.exemplo && !!aoAbrir;
  const descricao = `${nome}, ${registro.titulo}, ${diaDoMes(registro.data)} de ${mesCurto(registro.data)} às ${formatarHora(registro.data)}`;

  return (
    <View style={estilos.linha}>
      <View style={estilos.colunaDaData}>
        {mostrarData && (
          <>
            <Text style={[tipo.titulo2, { color: cores.tinta }]}>{diaDoMes(registro.data)}</Text>
            <Text style={[tipo.legenda, { color: cores.suave, marginTop: -2 }]}>
              {mesCurto(registro.data)}
            </Text>
          </>
        )}
      </View>
      <Trilho
        inicio={inicio}
        fim={fim}
        no={
          <View
            style={[
              estilos.no,
              registro.exemplo
                ? { borderColor: cor, backgroundColor: cores.fundo }
                : { borderColor: cores.fundo, backgroundColor: cor },
            ]}
          />
        }
      />
      <Pressable
        accessibilityRole={abrivel ? 'button' : undefined}
        accessibilityLabel={registro.exemplo ? `${descricao}. Registro de exemplo.` : descricao}
        disabled={!abrivel}
        onPress={() => aoAbrir?.(registro)}
        style={({ pressed }) => [
          estilos.conteudo,
          registro.exemplo ? estilos.conteudoDeExemplo : estilos.conteudoReal,
          pressed && { backgroundColor: cores.superficieSuave },
        ]}
      >
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[tipo.legenda, { color: cor }]}>
            {nome} às {formatarHora(registro.data)}
          </Text>
          <Text style={[tipo.titulo3, { color: cores.tinta }]}>{registro.titulo}</Text>
          {registro.detalhe ? (
            <Text style={[tipo.apoio, { color: cores.suave }]} numberOfLines={2}>
              {registro.detalhe}
            </Text>
          ) : null}
        </View>
        {registro.exemplo ? (
          <Text style={[tipo.legenda, estilos.exemplo]}>Exemplo</Text>
        ) : abrivel ? (
          <Ionicons name="chevron-forward" size={20} color={cores.suave} />
        ) : null}
      </Pressable>
    </View>
  );
}

/** A marca de "agora": separa o que vem pela frente do que já aconteceu. */
export function MarcoDeHoje({ texto, inicio, fim }: { texto: string; inicio?: boolean; fim?: boolean }) {
  return (
    <View style={[estilos.linha, { minHeight: 52 }]}>
      <View style={estilos.colunaDaData}>
        <Text style={[tipo.rotulo, { color: cores.primaria, marginTop: 4 }]}>Hoje</Text>
      </View>
      <Trilho inicio={inicio} fim={fim} no={<View style={estilos.noDeHoje} />} />
      <View style={estilos.conteudoDeHoje}>
        <Text style={[tipo.legenda, { color: cores.primaria }]}>{texto}</Text>
        <View style={estilos.reguaDeHoje} />
      </View>
    </View>
  );
}

/** Título de um trecho (Próximos, um mês), com o trilho passando por trás. */
export function TrechoDaTrilha({ titulo, inicio }: { titulo: string; inicio?: boolean }) {
  return (
    <View style={estilos.linha}>
      <View style={estilos.colunaDaData} />
      <Trilho inicio={inicio} />
      <Text style={[tipo.titulo3, estilos.titulo]}>{titulo}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  linha: { flexDirection: 'row', alignItems: 'stretch' },
  colunaDaData: { width: COLUNA_DA_DATA, alignItems: 'flex-end', paddingTop: 12 },
  colunaDoTrilho: { width: COLUNA_DO_TRILHO, alignItems: 'center' },
  linhaDoTrilho: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: cores.trilho,
  },
  no: {
    marginTop: ALTURA_DO_NO - 7,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
  },
  noDeHoje: {
    marginTop: 17,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: cores.primaria,
    borderWidth: 4,
    borderColor: cores.primariaClara,
  },
  conteudo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 5,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: raio.cartao,
  },
  conteudoReal: { backgroundColor: cores.superficie },
  conteudoDeExemplo: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: cores.trilho,
  },
  exemplo: {
    alignSelf: 'flex-start',
    color: cores.suave,
    backgroundColor: translucida(cores.trilho, 0.4),
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: raio.pilula,
    overflow: 'hidden',
  },
  conteudoDeHoje: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 4 },
  reguaDeHoje: { flex: 1, height: 2, backgroundColor: translucida(cores.primaria, 0.35) },
  titulo: { flex: 1, color: cores.tinta, paddingTop: 18, paddingBottom: 6, paddingLeft: 4 },
});
