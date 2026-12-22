import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Badge, Body, Button, Card, Display, Empty, Greeting, Label, Row, Screen, Small, Stat, StoredImage, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { aed, STAGES, budgetText } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';
import type { Project } from '@/lib/types';

type Row = Project & { quotes: { count: number }[] };

export default function ClientHome() {
  const t = useT();
  const { profile } = useAuth();
  const [list, setList] = useState<Row[] | null>(null);

  const load = useCallback(async () => {
    const { data } = await supabase.from('projects').select('*, quotes(count)').eq('owner_id', profile!.id).order('created_at', { ascending: false });
    setList((data ?? []) as Row[]);
  }, [profile]);
  useFocusEffect(useCallback(() => { load(); }, [load]));

  const active = list?.filter((p) => p.status === 'awarded').length ?? 0;
  const quotes = list?.reduce((s, p) => s + (p.status === 'open' ? p.quotes[0]?.count ?? 0 : 0), 0) ?? 0;

  return (
    <Screen onRefresh={load}>
      <Greeting name={profile!.name} onBell={() => load()} />
      <Display>Hi, {profile!.name.split(' ')[0]}{'\n'}Welcome back</Display>
      <Row>
        <Stat label="Projects" value={String(list?.length ?? '–')} />
        <Stat label="New quotes" value={String(quotes)} />
        <Stat label="Active jobs" value={String(active)} />
      </Row>

      <Card style={{ backgroundColor: t.hero, borderColor: t.hero }}>
        <Label style={{ color: t.heroSub }}>UAE pre-qualified tendering</Label>
        <Title style={{ color: t.onHero, fontSize: 22, lineHeight: 28 }}>Post your job once. Compare verified contractors in hours.</Title>
        <Button title="Post a job" kind="accent" onPress={() => router.push('/(client)/post')} style={{ alignSelf: 'flex-start' }} />
      </Card>

      <Title>My projects</Title>
      {list === null ? <Small muted>Loading…</Small> : list.length === 0 ? <Empty text="You have not posted a project yet. It takes about three minutes, and quotes usually arrive the same day." /> : null}
      {list?.map((p) => {
        const n = p.quotes[0]?.count ?? 0;
        const [badge, tone] = p.dispute_open ? ['Dispute', 'error'] as const : p.status === 'done' ? ['Complete', 'success'] as const
          : p.status === 'awarded' ? ['In progress', 'accent'] as const : p.status === 'closed' ? ['Closed', 'muted'] as const : [`${n} ${n === 1 ? 'quote' : 'quotes'}`, 'muted'] as const;
        return (
          <Card key={p.id} onPress={() => router.push(p.status === 'awarded' || p.status === 'done' ? `/job/${p.id}` : `/project/${p.id}`)}>
            {p.photos[0] ? <StoredImage bucket="project-photos" path={p.photos[0]} style={{ height: 150 }} /> : null}
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}><Small muted>{p.area} · {p.prop_type}</Small><Title numberOfLines={1}>{p.title}</Title></View>
              <Badge text={badge} tone={tone} />
            </Row>
            <Row>
              <Stat label={p.award_price ? 'Awarded' : 'Budget'} value={p.award_price ? aed(p.award_price) : budgetText(p.budget)} />
              <Stat label={p.awarded_to ? 'Stage' : 'Timeline'} value={p.awarded_to ? (p.status === 'done' ? 'Handed over' : STAGES[p.stage]) : `${p.days} days`} />
            </Row>
          </Card>
        );
      })}
      <Body muted>Renovation work usually needs approval from Dubai Municipality or your community developer (NOC). Verified contractors handle drawings and submissions.</Body>
    </Screen>
  );
}
