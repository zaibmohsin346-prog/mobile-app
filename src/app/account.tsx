import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Switch } from 'react-native';
import { Badge, Body, Button, Card, Display, Notice, Row, Screen, Small, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { registerForPush } from '@/lib/push';
import { callFn, supabase } from '@/lib/supabase';

export default function Account() {
  const { profile, verification, session, signOut, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [deleting, setDeleting] = useState(false);
  if (!profile) return null;

  const payouts = async () => {
    setBusy(true); setErr('');
    try {
      const { url } = await callFn<{ url: string }>('connect-onboard', { return_url: Linking.createURL('/account') });
      await Linking.openURL(url);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Screen onRefresh={refresh}>
      <Display>Profile</Display>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Title>{profile.name}</Title>
          <Badge text={profile.role === 'admin' ? 'Admin' : profile.role === 'contractor' ? 'Contractor' : 'Client'} tone="dark" />
        </Row>
        {profile.company ? <Body>{profile.company}</Body> : null}
        <Small muted>{profile.mobile} · {session?.user.email}</Small>
        <Button kind="secondary" title="Edit details" onPress={() => router.push('/onboarding')} />
      </Card>
      <Card>
        <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <Body style={{ flex: 1 }}>Notifications{'\n'}<Small muted>New quotes, messages, payments and disputes</Small></Body>
          <Switch accessibilityLabel="Notifications" value={profile.notify} onValueChange={async (on) => {
            await supabase.from('profiles').update({ notify: on }).eq('id', profile.id);
            if (on && !(await registerForPush(profile.id))) Alert.alert('Notifications are off', 'Allow notifications for BuildLink in your phone settings.');
            refresh();
          }} />
        </Row>
      </Card>
      {profile.role === 'contractor' ? (
        <Card>
          <Title>Payouts</Title>
          <Body muted>{profile.payouts_enabled ? 'Your bank account is connected. Released milestones are paid to it, less the 10% platform fee.'
            : 'Connect your bank account with Stripe so released milestones can be paid to you.'}</Body>
          <Small muted>Verification: {verification?.status ?? 'not sent'}</Small>
          <Button kind={profile.payouts_enabled ? 'secondary' : 'accent'} busy={busy} title={profile.payouts_enabled ? 'Update payout details' : 'Set up payouts'} onPress={payouts} />
        </Card>
      ) : null}
      {profile.role === 'admin' ? <Button kind="accent" title="Open admin console" onPress={() => router.push('/admin')} /> : null}
      {err ? <Notice tone="error" text={err} /> : null}
      <Button kind="secondary" title="Sign out" onPress={() => Alert.alert('Sign out?', '', [{ text: 'Cancel', style: 'cancel' }, { text: 'Sign out', style: 'destructive', onPress: signOut }])} />
      <Button kind="danger" title="Delete account" busy={deleting} onPress={() => Alert.alert('Delete your account?',
        'This permanently deletes your profile, projects, quotes, messages and uploaded files. It cannot be undone.', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Delete', style: 'destructive', onPress: async () => {
            setDeleting(true);
            try { await callFn('delete-account', {}); await signOut(); }
            catch (e: any) { Alert.alert('Could not delete account', e.message); } finally { setDeleting(false); }
          } },
        ])} />
    </Screen>
  );
}
