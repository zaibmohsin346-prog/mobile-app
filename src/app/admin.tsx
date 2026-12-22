import { BarChart, byWeek } from '@/components/charts';
import { Stack } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking } from 'react-native';
import { Badge, Body, Button, Card, Chips, Empty, Field, Row, Screen, Small, Stat, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { aed, ago, budgetText } from '@/lib/format';
import { callFn, supabase } from '@/lib/supabase';
import type { Dispute, Project, Verification } from '@/lib/types';

function DocLink({ label, path }: { label: string; path: string }) {
  const open = async () => {
    const { data, error } = await supabase.storage.from('verification-docs').createSignedUrl(path, 600);
    if (error || !data) return Alert.alert('Could not open document');
    Linking.openURL(data.signedUrl);
  };
  return <Button kind="secondary" title={`View ${label}`} onPress={open} />;
}

function Review({ v, done }: { v: Verification; done: () => void }) {
  const [note, setNote] = useState(''); const [busy, setBusy] = useState('');
  const act = async (status: 'verified' | 'rejected') => {
    if (status === 'rejected' && !note.trim()) return Alert.alert('Add a reason so the contractor knows what to fix.');
    setBusy(status);
    const { error } = await supabase.rpc('review_verification', { c_id: v.contractor_id, p_status: status, p_note: note.trim() || null });
    setBusy('');
    if (error) return Alert.alert(error.message);
    done();
  };
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}><Title>{v.company}</Title><Small muted>{ago(v.submitted_at)}</Small></Row>
      <Small muted>Licence {v.licence} · {v.mobile}</Small>
      <Small muted>{v.trades.join(', ')} · {v.areas.join(', ')}</Small>
      {Object.entries(v.docs).map(([k, p]) => <DocLink key={k} label={k.replace('_', ' ')} path={p} />)}
      <Field label="Note (required to reject)" value={note} onChangeText={setNote} />
      <Row><Button style={{ flex: 1 }} kind="accent" title="Approve" busy={busy === 'verified'} onPress={() => act('verified')} />
        <Button style={{ flex: 1 }} kind="danger" title="Reject" busy={busy === 'rejected'} onPress={() => act('rejected')} /></Row>
    </Card>
  );
}

export default function Admin() {
  const { profile } = useAuth();
  const [tab, setTab] = useState('Verifications');
  const [vs, setVs] = useState<Verification[]>([]);
  const [ds, setDs] = useState<(Dispute & { project: Project | null })[]>([]);
  const [ps, setPs] = useState<Project[]>([]);

  const load = useCallback(async () => {
    const [{ data: v }, { data: d }, { data: p }] = await Promise.all([
      supabase.from('verifications').select('*').eq('status', 'pending').order('submitted_at'),
      supabase.from('disputes').select('*, project:projects(*)').eq('status', 'open').order('created_at'),
      supabase.from('projects').select('*').order('created_at', { ascending: false }).limit(200),
    ]);
    setVs((v ?? []) as Verification[]); setDs((d ?? []) as any); setPs((p ?? []) as Project[]);
  }, []);
  useEffect(() => { load(); }, [load]);

  if (profile?.role !== 'admin') return <Screen><Empty text="Admins only." /></Screen>;

  const resolve = (d: Dispute, outcome: 'refund' | 'release' | 'rework') =>
    Alert.alert(`${outcome[0].toUpperCase() + outcome.slice(1)} this dispute?`, outcome === 'refund' ? `Refunds ${aed(d.held)} held in escrow to the client.` : outcome === 'release' ? 'Pays the held amount to the contractor.' : 'Keeps money in escrow and lets work continue.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm', onPress: async () => { try { await callFn('resolve-dispute', { dispute_id: d.id, outcome }); load(); } catch (e: any) { Alert.alert(e.message); } } },
    ]);

  const value = ps.filter((p) => p.award_price).reduce((s, p) => s + Number(p.award_price), 0);
  return (
    <Screen onRefresh={load} edges={[]}>
      <Stack.Screen options={{ title: 'Admin' }} />
      <Row><Stat label="Pending checks" value={String(vs.length)} /><Stat label="Open disputes" value={String(ds.length)} /></Row>
      <Row><Stat label="Projects" value={String(ps.length)} /><Stat label="Awarded value" value={aed(value)} /></Row>
      <Card>
        <Title>Projects posted per week</Title>
        <BarChart label="Projects posted per week" format={(n) => `${n} project${n === 1 ? '' : 's'}`} data={byWeek(ps.map((p) => p.created_at))} />
        <Small muted>Last 8 weeks, labelled by the Monday each week starts.</Small>
      </Card>
      <Chips items={['Verifications', 'Disputes', 'Projects']} value={[tab]} onChange={(x) => setTab(x[0])} />
      {tab === 'Verifications' ? (vs.length ? vs.map((v) => <Review key={v.contractor_id} v={v} done={load} />) : <Empty text="No documents waiting for review." />) : null}
      {tab === 'Disputes' ? (ds.length ? ds.map((d) => (
        <Card key={d.id}>
          <Row style={{ justifyContent: 'space-between' }}><Title>{d.project?.title ?? 'Project'}</Title><Badge text={`By ${d.side}`} tone="error" /></Row>
          <Body>{d.reason}</Body>
          <Small muted>Held in escrow: {aed(d.held)} · {ago(d.created_at)}</Small>
          <Row><Button style={{ flex: 1 }} kind="secondary" title="Refund" onPress={() => resolve(d, 'refund')} />
            <Button style={{ flex: 1 }} kind="secondary" title="Rework" onPress={() => resolve(d, 'rework')} />
            <Button style={{ flex: 1 }} kind="accent" title="Release" onPress={() => resolve(d, 'release')} /></Row>
        </Card>
      )) : <Empty text="No open disputes." />) : null}
      {tab === 'Projects' ? ps.map((p) => (
        <Card key={p.id}>
          <Row style={{ justifyContent: 'space-between' }}><Title>{p.title}</Title><Badge text={p.dispute_open ? 'dispute' : p.status} tone={p.dispute_open ? 'error' : 'muted'} /></Row>
          <Small muted>{p.area} · {(p.award_price ? aed(p.award_price) : budgetText(p.budget))} · {ago(p.created_at)}</Small>
        </Card>
      )) : null}
    </Screen>
  );
}
