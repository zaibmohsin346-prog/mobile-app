import { router } from 'expo-router';
import { useState } from 'react';
import { Body, Button, Card, Chips, Field, H2, Notice, Screen } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { UAE_MOBILE } from '@/lib/format';
import { supabase } from '@/lib/supabase';

export default function Onboarding() {
  const { session, profile, refresh } = useAuth();
  const [role, setRole] = useState<'client' | 'contractor'>(profile?.role === 'contractor' ? 'contractor' : 'client');
  const [name, setName] = useState(profile?.name ?? '');
  const [mobile, setMobile] = useState(profile?.mobile ?? '');
  const [company, setCompany] = useState(profile?.company ?? '');
  const [licence, setLicence] = useState(profile?.licence ?? '');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const m = mobile.replace(/\s+/g, '');
    const bad = !name.trim() ? 'Enter your full name.' : !UAE_MOBILE.test(m) ? 'Enter a UAE mobile starting with 05 or +9715.'
      : role === 'contractor' && !company.trim() ? 'Enter your company name.' : role === 'contractor' && !licence.trim() ? 'Enter your trade licence number.' : '';
    if (bad) return setErr(bad);
    setBusy(true); setErr('');
    const row = { id: session!.user.id, role: profile?.role === 'admin' ? 'admin' : role, name: name.trim(), mobile: m,
      company: role === 'contractor' ? company.trim() : null, licence: role === 'contractor' ? licence.trim() : null };
    const { error } = await supabase.from('profiles').upsert(row);
    setBusy(false);
    if (error) return setErr(error.message);
    await refresh();
    router.replace('/');
  };

  return (
    <Screen edges={[]}>
      <H2>Who are you?</H2>
      <Chips items={['Get work done', 'Find work']} value={[role === 'client' ? 'Get work done' : 'Find work']} onChange={(v) => setRole(v[0] === 'Find work' ? 'contractor' : 'client')} />
      <Body muted>{role === 'client' ? 'Post projects, compare quotes and pay by stage.' : 'Browse jobs now. You can quote once our team has checked your licence and insurance.'}</Body>
      <Card>
        <Field label="Full name" value={name} onChangeText={setName} autoComplete="name" placeholder="Tariq Al Mansoori" />
        <Field label="UAE mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" autoComplete="tel" placeholder="0501234567" />
        {role === 'contractor' ? (
          <>
            <Field label="Company name" value={company} onChangeText={setCompany} placeholder="Al Noor Fit-Out LLC" />
            <Field label="Trade licence number" value={licence} onChangeText={setLicence} autoCapitalize="characters" placeholder="CN-4029182" />
          </>
        ) : null}
        {err ? <Notice tone="error" text={err} /> : null}
        <Button title="Save and continue" onPress={save} busy={busy} />
      </Card>
    </Screen>
  );
}
