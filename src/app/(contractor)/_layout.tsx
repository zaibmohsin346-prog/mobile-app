import Ionicons from '@expo/vector-icons/Ionicons';
import { font } from '@/lib/fonts';
import { Tabs } from 'expo-router/js-tabs';
import { useT } from '@/lib/theme';

export default function ContractorTabs() {
  const t = useT();
  const icon = (n: keyof typeof Ionicons.glyphMap) => ({ color, size }: { color: any; size: number }) => <Ionicons name={n} color={color} size={size} />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarLabelStyle: font('600'), tabBarActiveTintColor: t.text, tabBarInactiveTintColor: t.sub,
      tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.border, height: 84, paddingTop: 8 } }}>
      <Tabs.Screen name="work" options={{ title: 'Find work', tabBarIcon: icon('compass') }} />
      <Tabs.Screen name="dashboard" options={{ title: 'My jobs', tabBarIcon: icon('construct') }} />
      <Tabs.Screen name="verify" options={{ title: 'Verification', tabBarIcon: icon('shield-checkmark') }} />
      <Tabs.Screen name="me" options={{ title: 'Profile', tabBarIcon: icon('person') }} />
    </Tabs>
  );
}
