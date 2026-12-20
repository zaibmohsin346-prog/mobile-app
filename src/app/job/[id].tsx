import { EscrowBar } from '@/components/charts';
import { useStripe } from '@stripe/stripe-react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, View } from 'react-native';
import { Badge, Body, Button, Card, Empty, Field, H2, Loading, Notice, Row, Screen, Small, Stat, SwipeButton, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { aed, STAGES, waLink } from '@/lib/format';
import { callFn, supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';
import type { Dispute, Milestone, Project } from '@/lib/types';

type P = Project & { owner: { name: string; mobile: string } | null; pro: { company: string | null; name: string; mobile: string; payouts_enabled: boolean } | null };

export default function Job() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile } = useAuth();
  const t = useT();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const [p, setP] = useState<P | null | undefined>(undefined);
  const [ms, setMs] = useState<Milestone[]>([]);
  const [dispute, setDispute] = useState<Dispute | null>(null);
  const [paying, setPaying] = useState<Milestone | null>(null);
  const [reason, setReason] = useState('');
  const [showDispute, setShowDispute] = useState(false);
  const [busy, setBusy] = useState('');

  const load = useCallback(async () => {
    const [{ data: proj }, { data: m }, { data: d }] = await Promise.all([
      supabase.from('projects').select('*, owner:profiles!projects_owner_id_fkey(name, mobile), pro:profiles!projects_awarded_to_fkey(company, name, mobile, payouts_enabled)').eq('id', id).maybeSingle(),
      supabase.from('milestones').select('*').eq('project_id', id).order('idx'),
      supabase.from('disputes').select('*').eq('project_id', id).order('created_at', { ascending: false }).limit(1),
    ]);
    setP(proj as P | null); setMs((m ?? []) as Milestone[]); setDispute(((d ?? [])[0] as Dispute) ?? null);
  }, [id]);

  useEffect(() => {
    load();
    const ch = supabase.channel(`job-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'milestones', filter: `project_id=eq.${id}` }, load)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'projects', filter: `id=eq.${id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, load]);

  if (p === undefined) return <Loading />;
  if (!p || !p.awarded_to) return <Screen edges={[]}><Empty text="This job has not been awarded, or you do not have access to it." /></Screen>;

  const client = p.owner_id === profile!.id, pro = p.awarded_to === profile!.id;
  const sum = (f: (m: Milestone) => boolean) => ms.filter(f).reduce((s, m) => s + Number(m.amount), 0);
  const other = client ? p.pro : p.owner;
  const wa = client ? waLink(p.pro?.mobile) : null;

  const fund = async () => {
    try {
      const r = await callFn<{ paymentIntent: string; ephemeralKey: string; customer: string }>('create-payment-intent', { milestone_id: paying!.id });
      const init = await initPaymentSheet({
        merchantDisplayName: 'BuildLink', paymentIntentClientSecret: r.paymentIntent, customerId: r.customer, customerEphemeralKeySecret: r.ephemeralKey,
        applePay: { merchantCountryCode: 'AE' }, googlePay: { merchantCountryCode: 'AE', testEnv: __DEV__ }, returnURL: 'buildlink://stripe-redirect',
        defaultBillingDetails: { name: profile!.name },
      });
      if (init.error) throw new Error(init.error.message);
      const res = await presentPaymentSheet();
      if (res.error) { if (res.error.code !== 'Canceled') Alert.alert('Payment failed', res.error.message); return false; }
      setPaying(null);
      Alert.alert('Payment received', 'The money is held in escrow. It shows as funded in a few seconds.');
      load();
    } catch (e) { Alert.alert('Could not start payment', (e as Error).message); return false; }
  };
  const release = (m: Milestone) => Alert.alert(`Release ${aed(m.amount)}?`, `This pays ${p.pro?.company} for "${m.title}". It cannot be undone.`, [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Release', onPress: async () => {
      setBusy(m.id);
      try { await callFn('release-milestone', { milestone_id: m.id }); load(); } catch (e) { Alert.alert('Not released', (e as Error).message); }
      setBusy('');
    } },
  ]);
  const advance = async () => {
    setBusy('stage');
    const { error } = await supabase.rpc('advance_stage', { p_id: p.id });
    setBusy(''); if (error) Alert.alert(error.message); else load();
  };
  const raise = async () => {
    if (reason.trim().length < 15) return Alert.alert('Describe the problem in a sentence or two.');
    setBusy('dispute');
    const { error } = await supabase.rpc('raise_dispute', { p_id: p.id, p_reason: reason.trim() });
    setBusy('');
    if (error) return Alert.alert(error.message);
    setShowDispute(false); setReason(''); load();
  };

  return (
    <Screen edges={['bottom']} onRefresh={load}>
      <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}><Small muted>{client ? 'Your contractor' : 'Your client'}</Small><H2 numberOfLines={1}>{client ? p.pro?.company : other?.name}</H2><Small muted>{p.title} · {p.area}</Small></View>
        <Title>{aed(p.award_price)}</Title>
      </Row>
      <Row>
        <Button title="Chat" kind="secondary" style={{ flex: 1 }} onPress={() => router.push(`/chat/${p.id}/${p.awarded_to}`)} />
        {wa ? <Button title="WhatsApp" kind="secondary" style={{ flex: 1 }} onPress={() => Linking.openURL(wa)} /> : null}
      </Row>
      <Card style={{ backgroundColor: '#1C1C1C', borderColor: '#333333' }}>
        <Row>
          {[['Paid in', sum((m) => ['funded', 'released'].includes(m.status))], ['In escrow', sum((m) => m.status === 'funded')], ['Released', sum((m) => m.status === 'released')]].map(([l, v]) => (
            <View key={l as string} style={{ flex: 1 }}><Small style={{ color: '#A8A49C' }}>{l as string}</Small><Title style={{ color: '#F6F4EF' }}>{aed(v as number)}</Title></View>
          ))}
        </Row>
        <EscrowBar total={Number(p.award_price) || 0} released={sum((m) => m.status === 'released')} escrow={sum((m) => m.status === 'funded')} />
      </Card>
      {p.dispute_open ? <Notice tone="error" text="A dispute is open. Escrow is frozen and stages are paused while BuildLink reviews it. We contact both sides within one working day." /> : null}
      {dispute && !p.dispute_open ? <Small muted>Last dispute resolved: {dispute.resolution === 'refund' ? 'held funds refunded to the client' : dispute.resolution === 'release' ? 'held funds released to the contractor' : 're-work ordered'}.</Small> : null}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}><Title>Project stage</Title><Badge text={p.status === 'done' ? 'Complete' : STAGES[p.stage]} tone={p.status === 'done' ? 'success' : 'accent'} /></Row>
        {STAGES.map((s, i) => {
          const done = i < p.stage || p.status === 'done', cur = i === p.stage && !done;
          return (
            <Row key={s}>
              <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: done ? t.success : cur ? t.accent : t.muted }}>
                <Small style={{ color: done ? '#fff' : t.text, fontWeight: '700' }}>{done ? '✓' : String(i + 1)}</Small>
              </View>
              <Body muted={!done && !cur} style={cur ? { fontWeight: '600' } : undefined}>{s}</Body>
            </Row>
          );
        })}
        {pro && p.stage < 4 && p.status === 'awarded' ? <Button title={`Mark "${STAGES[p.stage + 1]}" reached`} onPress={advance} busy={busy === 'stage'} disabled={p.dispute_open} /> : null}
      </Card>

      <Title>Milestone payments</Title>
      <Body muted>Money is held in escrow and released when the client confirms the stage is done.</Body>
      {pro && !p.pro?.payouts_enabled ? <Notice text="Set up payouts from your Account so released money can reach your bank." /> : null}
      {ms.map((m) => {
        const unlocked = p.stage >= m.unlock_stage;
        const [b, tone] = m.status === 'released' ? ['Released', 'success'] as const : m.status === 'funded' ? ['In escrow', 'accent'] as const
          : m.status === 'refunded' ? ['Refunded', 'muted'] as const : m.status === 'processing' ? ['Processing', 'muted'] as const : ['Not funded', 'muted'] as const;
        return (
          <Card key={m.id}>
            <Row style={{ justifyContent: 'space-between' }}><View><Title>{m.title} ({m.pct}%)</Title><Small muted>Released at {STAGES[m.unlock_stage]}</Small></View><Badge text={b} tone={tone} /></Row>
            <Row style={{ justifyContent: 'space-between' }}>
              <Title>{aed(m.amount)}</Title>
              {client && ['unfunded', 'processing'].includes(m.status) && !p.dispute_open ? <Button title="Fund" onPress={() => setPaying(m)} /> : null}
              {client && m.status === 'funded' ? <Button title="Release" onPress={() => release(m)} busy={busy === m.id} disabled={!unlocked || p.dispute_open} /> : null}
            </Row>
            {m.status === 'funded' && !unlocked ? <Small muted>Release unlocks once the contractor reaches {STAGES[m.unlock_stage]}.</Small> : null}
            {pro && m.status === 'funded' ? <Small muted>Funded and held for you. You receive {aed(m.amount * 0.9)} after BuildLink's 10% fee.</Small> : null}
            {paying?.id === m.id ? (
              <View style={{ gap: 10 }}>
                <Body>Pay {aed(m.amount)} into escrow by card, Apple Pay or Google Pay.</Body>
                <SwipeButton label="Swipe to pay" onConfirm={fund} />
                <Button title="Cancel" kind="secondary" onPress={() => setPaying(null)} />
              </View>
            ) : null}
          </Card>
        );
      })}

      {(client || pro) && p.status === 'awarded' && !p.dispute_open ? (
        showDispute ? (
          <Card>
            <Title>Raise a dispute</Title>
            <Body muted>Money in escrow is frozen while our team reviews. Both sides are contacted within one working day.</Body>
            <Field label="What went wrong?" value={reason} onChangeText={setReason} multiline />
            <Row><Button title="Cancel" kind="secondary" style={{ flex: 1 }} onPress={() => setShowDispute(false)} /><Button title="Send" kind="danger" style={{ flex: 1 }} onPress={raise} busy={busy === 'dispute'} /></Row>
          </Card>
        ) : <Button title="Raise a dispute" kind="secondary" onPress={() => setShowDispute(true)} />
      ) : null}
    </Screen>
  );
}
