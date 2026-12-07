import Ionicons from '@expo/vector-icons/Ionicons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Cartao } from '@/components/formulario';
import { Carregando, Etiqueta, FaixaDeErro, NomeDoIcone, Vazio } from '@/components/ui';
import { cores, espaco, tipo } from '@/constants/tema';
import { DetalheDoExame, detalharExame, enderecoDoAnexo, mensagemDaFalha } from '@/lib/api';
import { formatarDataHora, formatarDataLonga, formatarHora, quando } from '@/lib/datas';
import { ApiError } from '@/lib/http-client';

/** Detalhe do exame e seus anexos; cada anexo abre por uma URL temporária (OpenAttachment). */
export default function ExameScreen() {
  const margens = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [exame, setExame] = useState<DetalheDoExame | null>(null);
  const [indisponivel, setIndisponivel] = useState(false);
  const [abrindo, setAbrindo] = useState<string | null>(null);
  const [erro, setErro] = useState('');

  const carregar = useCallback(async () => {
    setErro('');
    try {
      setExame(await detalharExame(id));
    } catch (falha) {
      if (falha instanceof ApiError && falha.status === 404) setIndisponivel(true);
      else setErro(mensagemDaFalha(falha));
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void carregar();
    }, [carregar]),
  );

  async function abrir(anexoId: string) {
    setAbrindo(anexoId);
    setErro('');
    try {
      await Linking.openURL(await enderecoDoAnexo(anexoId));
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
    } finally {
      setAbrindo(null);
    }
  }

  if (indisponivel) {
    return <Vazio icone="document-outline" titulo="Exame indisponível" texto="Ele foi excluído ou não é seu." />;
  }
  if (!exame) {
    return erro ? <FaixaDeErro mensagem={erro} aoTentarDeNovo={() => void carregar()} /> : <Carregando />;
  }

  type Informacao = { icone: NomeDoIcone; rotulo: string; valor: string };
  const informacoes: Informacao[] = [];
  if (exame.profissional) {
    informacoes.push({ icone: 'person-outline', rotulo: 'Profissional ou laboratório', valor: exame.profissional });
  }
  if (exame.local) informacoes.push({ icone: 'location-outline', rotulo: 'Local', valor: exame.local });
  informacoes.push({ icone: 'create-outline', rotulo: 'Registrado em', valor: formatarDataHora(exame.registradoEm) });

  return (
    <ScrollView contentContainerStyle={[estilos.tela, { paddingBottom: margens.bottom + 32 }]}>
      <View style={{ gap: 8 }}>
        <View style={estilos.etiquetas}>
          <Etiqueta tipo="EXAME" />
          <Text style={[tipo.legenda, { color: cores.suave }]}>{quando(exame.dataHora)}</Text>
        </View>
        <Text style={[tipo.titulo1, { color: cores.tinta }]}>{exame.nome}</Text>
        <Text style={[tipo.corpoForte, { color: cores.suave }]}>
          {formatarDataLonga(exame.dataHora)}, às {formatarHora(exame.dataHora)}
        </Text>
      </View>

      <Cartao>
        {informacoes.map((informacao, indice) => (
          <View key={informacao.rotulo} style={[estilos.linha, indice > 0 && estilos.divisoria]}>
            <Ionicons name={informacao.icone} size={20} color={cores.primaria} />
            <View style={{ flex: 1 }}>
              <Text style={[tipo.legenda, { color: cores.suave }]}>{informacao.rotulo}</Text>
              <Text style={[tipo.corpo, { color: cores.tinta }]}>{informacao.valor}</Text>
            </View>
          </View>
        ))}
      </Cartao>

      {exame.anotacoes ? (
        <Cartao>
          <View style={{ padding: 16, gap: 6 }}>
            <Text style={[tipo.rotulo, { color: cores.tinta }]}>Anotações</Text>
            <Text style={[tipo.corpo, { color: cores.tinta }]}>{exame.anotacoes}</Text>
          </View>
        </Cartao>
      ) : null}

      <View style={{ gap: 12 }}>
        <Text style={[tipo.titulo2, { color: cores.tinta }]}>Anexos</Text>
        <FaixaDeErro mensagem={erro} />
        {exame.anexos.length === 0 ? (
          <Text style={[tipo.apoio, { color: cores.suave }]}>Nenhum arquivo anexado.</Text>
        ) : (
          <Cartao>
            {exame.anexos.map((anexo, indice) => (
              <Pressable
                key={anexo.id}
                accessibilityRole="button"
                accessibilityLabel={`Abrir ${anexo.nome}`}
                disabled={abrindo !== null}
                onPress={() => void abrir(anexo.id)}
                style={({ pressed }) => [estilos.linha, indice > 0 && estilos.divisoria, pressed && { opacity: 0.7 }]}
              >
                <Ionicons
                  name={anexo.tipo === 'application/pdf' ? 'document-text-outline' : 'image-outline'}
                  size={20}
                  color={cores.primaria}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[tipo.corpo, { color: cores.tinta }]} numberOfLines={1}>
                    {anexo.nome}
                  </Text>
                  <Text style={[tipo.legenda, { color: cores.suave }]}>{tamanhoLegivel(anexo.tamanho)}</Text>
                </View>
                <Ionicons name={abrindo === anexo.id ? 'hourglass-outline' : 'open-outline'} size={18} color={cores.suave} />
              </Pressable>
            ))}
          </Cartao>
        )}
      </View>
    </ScrollView>
  );
}

function tamanhoLegivel(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const estilos = StyleSheet.create({
  tela: { padding: espaco.tela, paddingTop: 4, gap: 20, width: '100%', maxWidth: 640, alignSelf: 'center' },
  etiquetas: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  divisoria: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.linha },
});
