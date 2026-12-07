import Ionicons from '@expo/vector-icons/Ionicons';
import { Href, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NomeDoIcone } from '@/components/ui';
import { cores, espaco, raio, tipo, tiposDeRegistro, translucida } from '@/constants/tema';

interface Atalho {
  titulo: string;
  texto: string;
  icone: NomeDoIcone;
  cor: string;
  destino: Href;
}

const REGISTRAR: Atalho[] = [
  {
    titulo: 'Exame',
    texto: 'Com os arquivos do resultado (PDF ou imagem).',
    icone: 'document-attach-outline',
    cor: tiposDeRegistro.EXAME.cor,
    destino: '/exame/novo',
  },
  {
    titulo: 'Tratamento',
    texto: 'Medicamento, dose e intervalo, com aviso a cada dose.',
    icone: 'medkit-outline',
    cor: tiposDeRegistro.INICIO_TRATAMENTO.cor,
    destino: '/tratamento/novo',
  },
  {
    titulo: 'Medição',
    texto: 'Peso, pressão, glicemia e outras.',
    icone: 'pulse-outline',
    cor: tiposDeRegistro.MEDICAO.cor,
    destino: '/medicoes/nova',
  },
];

const ACOMPANHAR: Atalho[] = [
  {
    titulo: 'Evolução das medições',
    texto: 'Valores por tipo e período.',
    icone: 'trending-up-outline',
    cor: tiposDeRegistro.MEDICAO.cor,
    destino: '/medicoes',
  },
  {
    titulo: 'Lembretes',
    texto: 'Avisos de consultas, doses e lembretes avulsos.',
    icone: 'notifications-outline',
    cor: cores.avisoEscuro,
    destino: '/lembretes',
  },
  {
    titulo: 'Recuperar dados',
    texto: 'Restaurar o histórico a partir de uma cópia de segurança.',
    icone: 'cloud-download-outline',
    cor: cores.primaria,
    destino: '/recuperacao',
  },
];

/** Registros: o que o titular registra além das consultas, e o que acompanha. */
export default function RegistrosScreen() {
  const margens = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={[estilos.tela, { paddingTop: margens.top + 16 }]}>
      <StatusBar style="dark" />
      <Text style={[tipo.titulo1, { color: cores.tinta }]}>Registros</Text>
      <Grupo titulo="Registrar" atalhos={REGISTRAR} />
      <Grupo titulo="Acompanhar" atalhos={ACOMPANHAR} />
    </ScrollView>
  );
}

function Grupo({ titulo, atalhos }: { titulo: string; atalhos: Atalho[] }) {
  const router = useRouter();
  return (
    <View style={{ gap: 10 }}>
      <Text style={[tipo.titulo2, { color: cores.tinta }]}>{titulo}</Text>
      <View style={estilos.cartao}>
        {atalhos.map((atalho, indice) => (
          <Pressable
            key={atalho.titulo}
            accessibilityRole="button"
            accessibilityLabel={atalho.titulo}
            onPress={() => router.push(atalho.destino)}
            style={({ pressed }) => [estilos.linha, indice > 0 && estilos.divisoria, pressed && { opacity: 0.7 }]}
          >
            <View style={[estilos.icone, { backgroundColor: translucida(atalho.cor, 0.12) }]}>
              <Ionicons name={atalho.icone} size={22} color={atalho.cor} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[tipo.corpoForte, { color: cores.tinta }]}>{atalho.titulo}</Text>
              <Text style={[tipo.apoio, { color: cores.suave }]}>{atalho.texto}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={cores.suave} />
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  tela: { padding: espaco.tela, gap: 24, width: '100%', maxWidth: 640, alignSelf: 'center' },
  cartao: { backgroundColor: cores.superficie, borderRadius: raio.cartao, overflow: 'hidden' },
  linha: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  divisoria: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: cores.linha },
  icone: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
