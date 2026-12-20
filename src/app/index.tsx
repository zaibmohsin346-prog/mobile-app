import { Redirect } from 'expo-router';
import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';

export default function Index() {
  const { profile } = useAuth();
  if (!profile) return <Loading />;
  if (profile.role === 'admin') return <Redirect href="/admin" />;
  return <Redirect href={profile.role === 'contractor' ? '/(contractor)/work' : '/(client)/home'} />;
}
