import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Badge, Body, Card, Chips, Display, Empty, Greeting, Notice, Row, Screen, Small, Stat, StoredImage, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { aed, ago, PROP_TYPES, budgetText, daysText } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Project } from '@/lib/types';

export default function FindWork() {
  const { profile, verification } = useAuth();
  const [jobs, setJobs] = useState<Project[] | null>(null);
  const [mine, setMine] = useState<Set<string>>(new Set());
  const [filter, setFilter] = useState('All');

  const load = useCallback(async () => {
    const [{ data }, { data: q }] = await Promise.all([
      supabase.from('projects').select('*').eq('status', 'open').neq('owner_id', profile!.id).order('created_at', { ascending: false }).limit(100),
      supabase.from('quotes').select('project_id').eq('contractor_id', profile!.id),
    ]);
    setJobs((data ?? []) as Project[]); setMine(new Set((q ?? []).map((x) => x.project_id)));
  }, [profile]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const v = verification?.status;
  const list = (jobs ?? []).filter((j) => filter === 'All' || j.prop_type === filter);
  return (
    <Screen onRefresh={load}>
      <Greeting name={profile!.name} sub={v === 'verified' ? 'Verified contractor' : 'Welcome back'} onBell={() => router.push('/(contractor)/dashboard')} />
      <Display>Steady, qualified{'\n'}jobs.</Display>
      <Row><Stat label="Open jobs" value={String(jobs?.length ?? '–')} /><Stat label="Quoted" value={String(mine.size)} /><Stat label="Status" value={v === 'verified' ? 'Verified' : v === 'pending' ? 'In review' : 'Not verified'} /></Row>
      {v !== 'verified' ? <Notice text={v === 'pending' ? 'Your documents are with our team. You can quote once they approve you.' : v === 'rejected' ? `Not approved${verification?.note ? ': ' + verification.note : ''}. Update your documents in Verification.` : 'Send your trade licence and insurance in the Verification tab to start quoting.'} /> : null}
      <Chips items={['All', ...PROP_TYPES]} value={[filter]} onChange={(x) => setFilter(x[0])} />
      {jobs === null ? <Small muted>Loading…</Small> : list.length === 0 ? <Empty text="No open jobs right now. New projects appear here the moment clients post them." /> : null}
      {list.map((j) => (
        <Card key={j.id} onPress={() => router.push(`/project/${j.id}`)}>
          {j.photos[0] ? <StoredImage bucket="project-photos" path={j.photos[0]} style={{ height: 150 }} /> : null}
          <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <View style={{ flex: 1 }}><Title numberOfLines={1}>{j.title}</Title><Small muted numberOfLines={1}>{j.service} · {j.prop_type} · {j.area}</Small></View>
            <Badge text={mine.has(j.id) ? 'Quoted' : ago(j.created_at)} tone={mine.has(j.id) ? 'accent' : 'muted'} />
          </Row>
          <Body muted numberOfLines={3}>{j.description}</Body>
          <Row><Stat label="Budget" value={budgetText(j.budget)} /><Stat label="Timeline" value={daysText(j.days)} /></Row>
        </Card>
      ))}
    </Screen>
  );
}
