import Ionicons from '@expo/vector-icons/Ionicons';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Botao, Campo, Chip, FaixaDeErro } from '@/components/ui';
import { cores, espaco, raio, tipo } from '@/constants/tema';
import { entrar, mensagemDaFalha } from '@/lib/api';
import { sessao } from '@/lib/sessao';

const CONTAS_DE_DEMONSTRACAO = [
  { nome: 'Ana Souza', email: 'ana@personalhealth.dev', senha: 'senha-da-ana' },
  { nome: 'Bruno Lima', email: 'bruno@personalhealth.dev', senha: 'senha-do-bruno' },
];

/**
 * Passo 1 do fluxo: o titular entra e a API devolve o token da sessão deste
 * aparelho. Com a sessão iniciada, as rotas protegidas abrem as abas.
 */
export default function EntrarScreen() {
  const margens = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [senhaVisivel, setSenhaVisivel] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState('');

  const preenchido = email.trim() !== '' && senha !== '';

  async function aoEntrar() {
    if (!preenchido) return;
    setOcupado(true);
    setErro('');
    try {
      sessao.iniciar(await entrar(email.trim(), senha));
    } catch (falha) {
      setErro(mensagemDaFalha(falha));
      setOcupado(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: cores.primariaProfunda }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar style="light" />
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        bounces={false}
      >
        <View style={[estilos.marca, { paddingTop: margens.top + 40 }]}>
          <View style={estilos.simbolo}>
            <Ionicons name="add" size={34} color={cores.primariaProfunda} />
          </View>
          <Text style={[tipo.destaque, { color: cores.sobrePrimaria }]}>PersonalHealth</Text>
          <Text style={[tipo.corpo, { color: cores.primariaClara, maxWidth: 320 }]}>
            Suas consultas, retornos e avisos de saúde num só lugar.
          </Text>
        </View>

        <View style={[estilos.painel, { paddingBottom: margens.bottom + 24 }]}>
          <View style={estilos.formulario}>
            <Text style={[tipo.titulo2, { color: cores.tinta }]}>Entrar</Text>
            <Campo
              rotulo="E-mail"
              icone="mail-outline"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="next"
              placeholder="voce@exemplo.com"
            />
            <Campo
              rotulo="Senha"
              icone="lock-closed-outline"
              value={senha}
              onChangeText={setSenha}
              secureTextEntry={!senhaVisivel}
              autoComplete="current-password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={aoEntrar}
              direita={
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={senhaVisivel ? 'Esconder senha' : 'Mostrar senha'}
                  onPress={() => setSenhaVisivel((visivel) => !visivel)}
                  hitSlop={10}
                >
                  <Ionicons
                    name={senhaVisivel ? 'eye-off-outline' : 'eye-outline'}
                    size={22}
                    color={cores.suave}
                  />
                </Pressable>
              }
            />
            <FaixaDeErro mensagem={erro} />
            <Botao
              titulo="Entrar"
              onPress={aoEntrar}
              ocupado={ocupado}
              desabilitado={!preenchido}
            />

            <View style={estilos.demonstracao}>
              <Text style={[tipo.apoio, { color: cores.suave }]}>
                Contas de demonstração (toque para preencher)
              </Text>
              <View style={estilos.contas}>
                {CONTAS_DE_DEMONSTRACAO.map((conta) => (
                  <Chip
                    key={conta.email}
                    rotulo={conta.nome}
                    escolhido={email === conta.email}
                    onPress={() => {
                      setEmail(conta.email);
                      setSenha(conta.senha);
                      setErro('');
                    }}
                  />
                ))}
              </View>
            </View>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const estilos = StyleSheet.create({
  marca: {
    paddingHorizontal: 28,
    paddingBottom: 40,
    gap: 12,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
  },
  simbolo: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: cores.aviso,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  painel: {
    flexGrow: 1,
    backgroundColor: cores.fundo,
    borderTopLeftRadius: raio.folha,
    borderTopRightRadius: raio.folha,
    paddingTop: 28,
    paddingHorizontal: espaco.tela,
  },
  formulario: { gap: 18, width: '100%', maxWidth: 480, alignSelf: 'center' },
  demonstracao: { gap: 10, marginTop: 8 },
  contas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
