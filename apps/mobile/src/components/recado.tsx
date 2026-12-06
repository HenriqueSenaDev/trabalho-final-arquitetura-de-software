import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cores, raio, tipo } from '@/constants/tema';
import { recado, useRecado } from '@/lib/recado';

const DURACAO_MS = 3200;
const nativo = Platform.OS !== 'web';

/**
 * Mostra o recado do topo da tela. Desce, fica alguns segundos e sobe; um
 * toque dispensa antes.
 */
export function MostradorDeRecados() {
  const atual = useRecado();
  const margens = useSafeAreaInsets();
  const [posicao] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!atual) return;
    posicao.setValue(0);
    Animated.spring(posicao, { toValue: 1, useNativeDriver: nativo, bounciness: 4 }).start();
    const tempo = setTimeout(() => {
      Animated.timing(posicao, { toValue: 0, duration: 180, useNativeDriver: nativo }).start(() =>
        recado.dispensar(atual.id),
      );
    }, DURACAO_MS);
    return () => clearTimeout(tempo);
  }, [atual, posicao]);

  if (!atual) return null;

  return (
    <View pointerEvents="box-none" style={[estilos.camada, { top: margens.top + 8 }]}>
      <Animated.View
        accessibilityLiveRegion="polite"
        style={[
          estilos.recado,
          {
            opacity: posicao,
            transform: [
              { translateY: posicao.interpolate({ inputRange: [0, 1], outputRange: [-24, 0] }) },
            ],
          },
        ]}
      >
        <Pressable style={estilos.conteudo} onPress={() => recado.dispensar(atual.id)}>
          <Ionicons name="checkmark-circle" size={22} color={cores.aviso} />
          <View style={{ flex: 1 }}>
            <Text style={[tipo.corpoForte, { color: cores.sobrePrimaria }]}>{atual.texto}</Text>
            {atual.detalhe ? (
              <Text style={[tipo.apoio, { color: cores.primariaClara }]}>{atual.detalhe}</Text>
            ) : null}
          </View>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const estilos = StyleSheet.create({
  camada: { position: 'absolute', left: 16, right: 16, alignItems: 'center', zIndex: 10 },
  recado: {
    width: '100%',
    maxWidth: 520,
    borderRadius: raio.cartao,
    backgroundColor: cores.primariaProfunda,
    shadowColor: cores.tinta,
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  conteudo: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14 },
});
