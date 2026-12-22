import Ionicons from '@expo/vector-icons/Ionicons';
import { font } from '@/lib/fonts';
import { Tabs } from 'expo-router/js-tabs';
import { useT } from '@/lib/theme';

export default function ClientTabs() {
  const t = useT();
  const icon = (n: keyof typeof Ionicons.glyphMap) => ({ color, size }: { color: any; size: number }) => <Ionicons name={n} color={color} size={size} />;
  return (
    <Tabs screenOptions={{ headerShown: false, tabBarLabelStyle: font('600'), tabBarActiveTintColor: t.text, tabBarInactiveTintColor: t.sub,
      tabBarStyle: { backgroundColor: t.surface, borderTopColor: t.border, height: 84, paddingTop: 8 } }}>
      <Tabs.Screen name="home" options={{ title: 'Home', tabBarIcon: icon('home') }} />
      <Tabs.Screen name="post" options={{ title: 'Post job', tabBarIcon: icon('add-circle') }} />
      <Tabs.Screen name="me" options={{ title: 'Profile', tabBarIcon: icon('person') }} />
    </Tabs>
  );
}
