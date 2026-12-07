import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

/**
 * Destino dos avisos deste aparelho. A Core API grava o deviceId da sessão e
 * o worker entrega o aviso genérico a ele pelo provedor de notificações, que
 * só aceita o push token do aparelho. Sem permissão, no navegador ou num
 * ambiente sem push, o aparelho entra com um identificador local e
 * simplesmente não recebe avisos.
 */
const identificadorLocal = `dev-${Platform.OS}-${Constants.sessionId}`;

export async function destinoDosAvisos(): Promise<string> {
  if (Platform.OS === 'web') return identificadorLocal;
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Lembretes',
        importance: Notifications.AndroidImportance.DEFAULT,
      });
    }
    let { status } = await Notifications.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await Notifications.requestPermissionsAsync());
    }
    if (status !== 'granted') return identificadorLocal;

    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const { data } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    return data;
  } catch {
    return identificadorLocal;
  }
}

/** Com o app aberto, o aviso também aparece (por padrão o sistema o esconderia). */
export function mostrarAvisosComOAppAberto(): void {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    }),
  });
}
