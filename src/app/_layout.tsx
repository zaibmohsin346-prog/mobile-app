import { usePush } from '@/lib/push';
import { StripeProvider } from '@stripe/stripe-react-native';
import { Redirect, Stack, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { FONTS, font } from '@/lib/fonts';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Loading } from '@/components/ui';
import { AuthProvider, useAuth } from '@/lib/auth';
import { useT } from '@/lib/theme';

function Gate() {
  const { session, profile, loading } = useAuth();
  usePush(profile?.id);
  const seg = useSegments();
  const t = useT();
  if (loading) return <Loading />;
  const at = seg[0] as string | undefined;
  if (!session && at !== 'sign-in') return <Redirect href="/sign-in" />;
  if (session && !profile && at !== 'onboarding') return <Redirect href="/onboarding" />;
  return (
    <Stack screenOptions={{ headerShadowVisible: false, headerStyle: { backgroundColor: t.bg }, headerTintColor: t.text, headerTitleStyle: font('700'), contentStyle: { backgroundColor: t.bg }, headerBackTitle: 'Back' }}>
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="onboarding" options={{ title: 'Your account' }} />
      <Stack.Screen name="(client)" options={{ headerShown: false }} />
      <Stack.Screen name="(contractor)" options={{ headerShown: false }} />
      <Stack.Screen name="project/[id]" options={{ title: 'Project' }} />
      <Stack.Screen name="job/[id]" options={{ title: 'Job & payments' }} />
      <Stack.Screen name="chat/[id]/[contractor]" options={{ title: 'Chat' }} />
      <Stack.Screen name="quote/[id]" options={{ title: 'Your quote', presentation: 'modal' }} />
      <Stack.Screen name="account" options={{ title: 'Account' }} />
      <Stack.Screen name="admin" options={{ title: 'Admin' }} />
    </Stack>
  );
}

export default function Root() {
  const t = useT();
  const [fontsReady] = useFonts(FONTS);
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: t.bg }}>
      <SafeAreaProvider>
        <StripeProvider publishableKey={process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY ?? ''} merchantIdentifier="merchant.ae.buildlink" urlScheme="buildlink">
          <AuthProvider>
            <StatusBar style="auto" />
            {fontsReady ? <Gate /> : <Loading />}
          </AuthProvider>
        </StripeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
