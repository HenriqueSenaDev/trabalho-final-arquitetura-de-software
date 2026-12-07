import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { cores, fontes } from '@/constants/tema';

export const unstable_settings = { initialRouteName: 'inicio' };

/** Três abas: a linha do tempo (Início), a gerência das consultas e os demais registros. */
export default function AbasLayout() {
  const margens = useSafeAreaInsets();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: cores.primaria,
        tabBarInactiveTintColor: cores.suave,
        tabBarLabelStyle: { fontFamily: fontes.negrito, fontSize: 12, lineHeight: 16 },
        tabBarStyle: {
          height: 60 + margens.bottom,
          paddingTop: 6,
          backgroundColor: cores.superficie,
          borderTopColor: cores.linha,
        },
        sceneStyle: { backgroundColor: cores.fundo },
      }}
    >
      <Tabs.Screen
        name="inicio"
        options={{
          title: 'Início',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="consultas"
        options={{
          title: 'Consultas',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} color={color} size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="registros"
        options={{
          title: 'Registros',
          tabBarIcon: ({ color, focused, size }) => (
            <Ionicons name={focused ? 'folder-open' : 'folder-open-outline'} color={color} size={size} />
          ),
        }}
      />
    </Tabs>
  );
}
