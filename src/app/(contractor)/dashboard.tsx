import { BarChart, byMonth } from '@/components/charts';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Badge, Card, Display, Empty, Row, Screen, Small, Stat, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { aed, STAGES } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Milestone, Project, Quote } from '@/lib/types';

type Bid = Quote & { project: Pick<Project, 'id' | 'title' | 'status' | 'awarded_to' | 'area'> | null };

export default function Dashboard() {
  const { profile } = useAuth();
  const [jobs, setJobs] = useState<Project[]>([]);
  const [bids, setBids] = useState<Bid[]>([]);
  const [ms, setMs] = useState<Milestone[]>([]);

  const load = useCallback(async () => {
    const [{ data: j }, { data: b }] = await Promise.all([
      supabase.from('projects').select('*').eq('awarded_to', profile!.id).order('awarded_at', { ascending: false }),
      supabase.from('quotes').select('*, project:projects(id, title, status, awarded_to, area)').eq('contractor_id', profile!.id).order('updated_at', { ascending: false }),
    ]);
    setJobs((j ?? []) as Project[]); setBids((b ?? []) as Bid[]);
    const ids = (j ?? []).map((x) => x.id);
    if (ids.length) { const { data: m } = await supabase.from('milestones').select('*').in('project_id', ids); setMs((m ?? []) as Milestone[]); }
  }, [profile]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const paid = ms.filter((m) => m.status === 'released').reduce((s, m) => s + Number(m.amount) * 0.9, 0);
  const held = ms.filter((m) => m.status === 'funded').reduce((s, m) => s + Number(m.amount), 0);
  return (
    <Screen onRefresh={load}>
      <Display>My jobs</Display>
      <Row><Stat label="Quotes sent" value={String(bids.length)} /><Stat label="Jobs won" value={String(jobs.length)} /></Row>
      <Row><Stat label="Paid out" value={aed(paid)} /><Stat label="In escrow for you" value={aed(held)} /></Row>
      <Card>
        <Title>Earnings, last 6 months</Title>
        <BarChart label="Earnings paid out per month" format={aed}
          data={byMonth(ms.filter((m) => m.status === 'released').map((m) => ({ at: m.released_at ?? null, amount: Number(m.amount) * 0.9 })))} />
        <Small muted>After the 10% platform fee. Tap a month to see its total.</Small>
      </Card>
      <Title>Active jobs</Title>
      {jobs.length === 0 ? <Empty text="No awarded jobs yet. When a client accepts your quote, it shows here." /> : null}
      {jobs.map((p) => (
        <Card key={p.id} onPress={() => router.push(`/job/${p.id}`)}>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}><Title numberOfLines={1}>{p.title}</Title><Small muted>{p.area} · {aed(p.award_price)} · {p.status === 'done' ? 'Handed over' : STAGES[p.stage]}</Small></View>
            <Badge text={p.dispute_open ? 'Dispute' : p.status === 'done' ? 'Complete' : 'Active'} tone={p.dispute_open ? 'error' : p.status === 'done' ? 'success' : 'accent'} />
          </Row>
        </Card>
      ))}
      <Title>My bids</Title>
      {bids.length === 0 ? <Empty text="You have not sent any quotes yet." /> : null}
      {bids.map((b) => {
        const st = b.project?.awarded_to === profile!.id ? ['Won', 'success'] : b.project?.awarded_to ? ['Not selected', 'muted'] : b.project?.status === 'closed' ? ['Closed', 'muted'] : ['Waiting', 'accent'];
        return (
          <Card key={b.id} onPress={() => router.push(b.project?.awarded_to === profile!.id ? `/job/${b.project_id}` : `/project/${b.project_id}`)}>
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}><Title numberOfLines={1}>{b.project?.title ?? 'Project'}</Title><Small muted>{aed(b.price)} · {b.days} days · {b.warranty}</Small></View>
              <Badge text={st[0]} tone={st[1] as 'muted'} />
            </Row>
          </Card>
        );
      })}
    </Screen>
  );
}
