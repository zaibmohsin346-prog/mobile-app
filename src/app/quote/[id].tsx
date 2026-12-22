import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { Body, Button, Chips, Field, Label, Loading, Notice, Row, Screen, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { aed, budgetText, daysText } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Project, Quote } from '@/lib/types';

export default function QuoteForm() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const [p, setP] = useState<Project | null>(null);
  const [old, setOld] = useState<Quote | null>(null);
  const [f, setF] = useState({ price: '', days: '', warranty: '1 year', start: '', note: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const [{ data: proj }, { data: q }] = await Promise.all([
        supabase.from('projects').select('*').eq('id', id).single(),
        supabase.from('quotes').select('*').eq('project_id', id).eq('contractor_id', profile!.id).maybeSingle(),
      ]);
      setP(proj as Project);
      if (q) { setOld(q as Quote); setF({ price: String(q.price), days: String(q.days), warranty: q.warranty, start: q.start_note ?? '', note: q.note }); }
    })();
  }, [id, profile]);
  if (!p) return <Loading />;

  const save = async () => {
    const price = Number(f.price), days = Number(f.days);
    const bad = !(price >= 100) ? 'Enter a price of at least AED 100.' : !(days >= 1) ? 'Enter how many days the work takes.' : f.note.trim().length < 20 ? 'Describe your scope in a sentence or two.' : '';
    if (bad) return setErr(bad);
    setBusy(true); setErr('');
    const row = { project_id: p.id, contractor_id: profile!.id, price, days, warranty: f.warranty, start_note: f.start.trim() || null, note: f.note.trim(), updated_at: new Date().toISOString() };
    const { error } = old ? await supabase.from('quotes').update(row).eq('id', old.id) : await supabase.from('quotes').insert(row);
    setBusy(false);
    if (error) return setErr(error.message.includes('row-level') ? 'You can quote once your account is verified and while the job is open.' : error.message);
    router.back();
  };

  return (
    <Screen edges={[]}>
      <Title>{p.title}</Title>
      <Body muted>{p.area} · client budget {budgetText(p.budget)} · {daysText(p.days)}</Body>
      <Row>
        <View style={{ flex: 1 }}><Field label="Price (AED)" value={f.price} onChangeText={(v) => setF({ ...f, price: v })} keyboardType="number-pad" placeholder={p.budget > 100 ? String(p.budget) : "e.g. 25000"} /></View>
        <View style={{ flex: 1 }}><Field label="Days" value={f.days} onChangeText={(v) => setF({ ...f, days: v })} keyboardType="number-pad" placeholder={String(p.days)} /></View>
      </Row>
      <Label muted>Warranty</Label>
      <Chips items={['6 months', '1 year', '2 years', '5 years']} value={[f.warranty]} onChange={(v) => setF({ ...f, warranty: v[0] })} />
      <Field label="Earliest start" value={f.start} onChangeText={(v) => setF({ ...f, start: v })} placeholder="In 3 days" />
      <Field label="Scope & message" value={f.note} onChangeText={(v) => setF({ ...f, note: v })} multiline placeholder="What is included, materials, exclusions, payment stages…" />
      <Body muted>Payments are split 30% / 40% / 30% and held in escrow. BuildLink keeps a 10% fee from each payout.</Body>
      {err ? <Notice tone="error" text={err} /> : null}
      <Button title={old ? 'Update quote' : 'Send quote'} onPress={save} busy={busy} />
    </Screen>
  );
}
