import { useFonts } from 'expo-font';
import { SplashScreen, Stack } from 'expo-router';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { MostradorDeRecados } from '@/components/recado';
import { arquivosDeFonte, cores, fontes } from '@/constants/tema';
import { mostrarAvisosComOAppAberto } from '@/lib/destino-dos-avisos';
import { useSessao } from '@/lib/sessao';

SplashScreen.preventAutoHideAsync().catch(() => undefined);
mostrarAvisosComOAppAberto();

/**
 * Navegação do aplicativo:
 *
 *   Entrar ──► abas: Início (linha do tempo) | Consultas (gerência) | Registros
 *                      │                         │                     │
 *                      ├──── Consulta (detalhe) ◄┘──► Editar consulta   ├──► Novo exame
 *                      │                         └──► Nova consulta    ├──► Novo tratamento
 *                      ├──── Exame (detalhe e anexos)                  ├──► Nova medição
 *                      ├──── Tratamento ──► Revisar | Encerrar         ├──► Medições (evolução)
 *                      └──── Medições                                  ├──► Lembretes ──► Novo lembrete
 *                                                                      └──► Recuperar dados
 *
 * As rotas protegidas só existem com sessão: entrar leva às abas, e sair
 * (ou um 401 da API) leva de volta à tela Entrar.
 */
export default function RootLayout() {
  const [fontesProntas, falhaNasFontes] = useFonts(arquivosDeFonte);
  const logado = useSessao() !== null;
  const pronto = fontesProntas || !!falhaNasFontes;

  useEffect(() => {
    if (pronto) SplashScreen.hideAsync().catch(() => undefined);
  }, [pronto]);

  if (!pronto) return null;

  return (
    <SafeAreaProvider>
      <View style={{ flex: 1, backgroundColor: cores.fundo }}>
        <Stack
          screenOptions={{
            headerStyle: { backgroundColor: cores.fundo },
            headerShadowVisible: false,
            headerTintColor: cores.tinta,
            headerTitleStyle: { fontFamily: fontes.negrito, fontSize: 17 },
            headerBackButtonDisplayMode: 'minimal',
            contentStyle: { backgroundColor: cores.fundo },
          }}
        >
          <Stack.Protected guard={!logado}>
            <Stack.Screen name="index" options={{ headerShown: false }} />
          </Stack.Protected>
          <Stack.Protected guard={logado}>
            <Stack.Screen name="(abas)" options={{ headerShown: false }} />
            <Stack.Screen
              name="consulta/nova"
              options={{ title: 'Nova consulta', presentation: 'modal' }}
            />
            <Stack.Screen name="consulta/[id]/index" options={{ title: '' }} />
            <Stack.Screen name="consulta/[id]/editar" options={{ title: 'Editar consulta' }} />
            <Stack.Screen name="exame/novo" options={{ title: 'Novo exame', presentation: 'modal' }} />
            <Stack.Screen name="exame/[id]" options={{ title: '' }} />
            <Stack.Screen name="tratamento/novo" options={{ title: 'Novo tratamento', presentation: 'modal' }} />
            <Stack.Screen name="tratamento/[id]/index" options={{ title: '' }} />
            <Stack.Screen name="tratamento/[id]/revisar" options={{ title: 'Revisar tratamento' }} />
            <Stack.Screen name="medicoes/index" options={{ title: 'Medições' }} />
            <Stack.Screen name="medicoes/nova" options={{ title: 'Nova medição', presentation: 'modal' }} />
          </Stack.Protected>
        </Stack>
        <MostradorDeRecados />
      </View>
    </SafeAreaProvider>
  );
}
