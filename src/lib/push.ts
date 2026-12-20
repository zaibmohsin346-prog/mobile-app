import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { supabase } from './supabase';

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

/** Asks permission once and saves this device's Expo push token on the profile. */
export async function registerForPush(userId: string) {
  if (!Device.isDevice) return null; // simulators cannot receive pushes
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', { name: 'BuildLink', importance: Notifications.AndroidImportance.HIGH });
  }
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) { console.warn('Push: run `eas init` so the app has an EAS project id.'); return null; }
  const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
  await supabase.from('profiles').update({ push_token: token }).eq('id', userId);
  return token;
}

/** Clears the token so a signed-out phone stops getting someone's alerts. */
export async function unregisterPush(userId: string) {
  await supabase.from('profiles').update({ push_token: null }).eq('id', userId);
}

/** Registers when signed in and opens the right screen when a notification is tapped. */
export function usePush(userId: string | undefined) {
  useEffect(() => {
    if (!userId) return;
    registerForPush(userId).catch((e) => console.warn('Push registration failed', e));
  }, [userId]);

  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = last?.notification.request.content.data?.url;
    if (userId && typeof url === 'string' && url.startsWith('/')) router.push(url as never);
  }, [last, userId]);
}
