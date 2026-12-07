import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { CampoDeInstante, instanteVazio, Secao, TelaDeFormulario } from '@/components/formulario';
import { Botao, Campo, Chip } from '@/components/ui';
import { cores, espaco, raio, tipo } from '@/constants/tema';
import {
  ANEXOS_POR_EXAME,
  ArquivoEscolhido,
  mensagemDaFalha,
  registrarExame,
  TAMANHO_MAXIMO_DO_ANEXO,
  TIPOS_DE_ANEXO,
} from '@/lib/api';
import { instante } from '@/lib/datas';
import { recado } from '@/lib/recado';

const EXAMES_COMUNS = ['Hemograma', 'Glicemia', 'Colesterol', 'Raio-X', 'Ultrassonografia', 'Eletrocardiograma'];

/**
 * Registrar exame com anexos (Histórico → RequestAttachmentUpload e
 * FinalizeExam). Os arquivos vão direto ao armazenamento de anexos por URL
 * temporária; a API confere cada um antes de gravar o exame.
 */
export default function NovoExameScreen() {
  const router = useRouter();
  const [nome, setNome] = useState('');
  const [quando, setQuando] = useState(instanteVazio);
  const [profissional, setProfissional] = useState('');
  const [local, setLocal] = useState('');
  const [anotacoes, setAnotacoes] = useState('');
  const [arquivos, setArquivos] = useState<ArquivoEscolhido[]>([]);
  const [erro, setErro] = useState('');
  const [ocupado, setOcupado] = useState(false);

  async function escolherArquivos() {
    const escolha = await DocumentPicker.getDocumentAsync({
      type: TIPOS_DE_ANEXO,
      multiple: true,
      copyToCacheDirectory: true,
    });
    if (escolha.canceled) return;
    const novos: ArquivoEscolhido[] = [];
    for (const arquivo of escolha.assets) {
      const tipoDoArquivo = arquivo.mimeType ?? '';
      if (!TIPOS_DE_ANEXO.includes(tipoDoArquivo)) {
        setErro(`${arquivo.name}: o anexo precisa ser PDF, JPEG ou PNG.`);
        return;
      }
      if (!arquivo.size || arquivo.size > TAMANHO_MAXIMO_DO_ANEXO) {
        setErro(`${arquivo.name}: o anexo precisa ter até 20 MB.`);
        return;
      }
      novos.push({ uri: arquivo.uri, nome: arquivo.name, tipo: tipoDoArquivo, tamanho: arquivo.size });
    }
    const todos = [...arquivos, ...novos];
    if (todos.length > ANEXOS_POR_EXAME) {
      setErro(`Um exame aceita até ${ANEXOS_POR_EXAME} arquivos.`);
      return;
    }
    setErro('');
    setArquivos(todos);
  }

  async function aoSalvar() {
    const dataHora = instante(quando.data, quando.hora);
    if (!nome.trim() || !dataHora) {
      setErro(!nome.trim() ? 'Informe o nome do exame.' : 'Confira a data (DD/MM/AAAA) e a hora (HH:MM).');
      return;
    }
    setOcupado(true);
    setErro('');
    try {
      const exame = await registrarExame({
        nome: nome.trim(),
        dataHora,
        profissional: profissional.trim() || undefined,
        local: local.trim() || undefined,
        anotacoes: anotacoes.trim() || undefined,
        arquivos,
      });
      recado.mostrar('Exame registrado', `${exame.anexos.length} anexo(s) conferido(s).`);
      router.back();
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
      setOcupado(false);
    }
  }

  return (
    <TelaDeFormulario erro={erro} rotuloDoBotao="Registrar exame" ocupado={ocupado} aoEnviar={aoSalvar}>
      <Secao>
        <Campo rotulo="Exame" value={nome} onChangeText={setNome} placeholder="Ex.: Hemograma completo" />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ marginHorizontal: -espaco.tela }}
          contentContainerStyle={{ gap: 8, paddingHorizontal: espaco.tela }}
        >
          {EXAMES_COMUNS.map((exame) => (
            <Chip key={exame} rotulo={exame} escolhido={nome.trim() === exame} onPress={() => setNome(exame)} />
          ))}
        </ScrollView>
      </Secao>

      <CampoDeInstante rotulo="Data do exame" valor={quando} aoMudar={setQuando} />

      <Secao>
        <Campo
          rotulo="Profissional ou laboratório (opcional)"
          icone="person-outline"
          value={profissional}
          onChangeText={setProfissional}
        />
        <Campo rotulo="Local (opcional)" icone="location-outline" value={local} onChangeText={setLocal} />
      </Secao>

      <Secao titulo="Anexos">
        <Text style={[tipo.apoio, { color: cores.suave }]}>
          PDF, JPEG ou PNG, até 20 MB cada. Os arquivos ficam privados: só abrem por um link temporário.
        </Text>
        {arquivos.map((arquivo) => (
          <View key={arquivo.uri} style={estilos.arquivo}>
            <Ionicons
              name={arquivo.tipo === 'application/pdf' ? 'document-text-outline' : 'image-outline'}
              size={20}
              color={cores.primaria}
            />
            <Text style={[tipo.corpo, { color: cores.tinta, flex: 1 }]} numberOfLines={1}>
              {arquivo.nome}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Remover ${arquivo.nome}`}
              hitSlop={8}
              onPress={() => setArquivos(arquivos.filter((outro) => outro !== arquivo))}
            >
              <Ionicons name="close-circle" size={22} color={cores.suave} />
            </Pressable>
          </View>
        ))}
        <Botao titulo="Escolher arquivos" icone="attach" variante="secundaria" onPress={() => void escolherArquivos()} />
      </Secao>

      <Secao>
        <Campo rotulo="Anotações (opcional)" value={anotacoes} onChangeText={setAnotacoes} multiline />
      </Secao>
    </TelaDeFormulario>
  );
}

const estilos = StyleSheet.create({
  arquivo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: raio.campo,
    backgroundColor: cores.superficie,
  },
});
