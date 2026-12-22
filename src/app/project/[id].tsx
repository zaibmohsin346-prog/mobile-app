import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, View } from 'react-native';
import { Badge, Body, Button, Card, Empty, H2, Label, Loading, Notice, Row, Screen, Small, Stat, StoredImage, SwipeButton, Title } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { aed, ago, waLink, budgetText, daysText } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import type { Project, Quote } from '@/lib/types';

type Q = Quote & { pro: { company: string | null; name: string; mobile: string } | null };

export default function ProjectScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { profile, verification } = useAuth();
  const [p, setP] = useState<Project | null | undefined>(undefined);
  const [quotes, setQuotes] = useState<Q[]>([]);
  const [pick, setPick] = useState<Q | null>(null);

  const load = useCallback(async () => {
    const [{ data: proj }, { data: qs }] = await Promise.all([
      supabase.from('projects').select('*').eq('id', id).maybeSingle(),
      supabase.from('quotes').select('*, pro:profiles!quotes_contractor_id_fkey(company, name, mobile)').eq('project_id', id).order('price'),
    ]);
    setP(proj as Project | null); setQuotes((qs ?? []) as Q[]);
  }, [id]);

  useEffect(() => {
    load();
    const ch = supabase.channel(`project-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'quotes', filter: `project_id=eq.${id}` }, load)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'projects', filter: `id=eq.${id}` }, load)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [id, load]);

  if (p === undefined) return <Loading />;
  if (!p) return <Screen edges={[]}><Empty text="This project no longer exists, or you do not have access to it." /></Screen>;

  const mine = p.owner_id === profile!.id;
  const isPro = profile!.role === 'contractor';
  const myQuote = quotes.find((q) => q.contractor_id === profile!.id);
  const award = async () => {
    const { error } = await supabase.rpc('award_quote', { q_id: pick!.id });
    if (error) { Alert.alert('Could not award', error.message); return false; }
    router.replace(`/job/${p.id}`);
  };
  const close = () => Alert.alert('Close to new quotes?', 'Contractors will no longer see this project.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Close', style: 'destructive', onPress: async () => { const { error } = await supabase.rpc('close_project', { p_id: p.id }); if (error) Alert.alert(error.message); load(); } },
  ]);

  return (
    <Screen edges={[]} onRefresh={load}>
      {p.photos.length ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          {p.photos.map((ph) => <StoredImage key={ph} bucket="project-photos" path={ph} style={{ width: 260, height: 170 }} />)}
        </ScrollView>
      ) : null}
      <Row style={{ flexWrap: 'wrap', gap: 8 }}><Badge text={p.service} /><Badge text={p.prop_type} />{p.status !== 'open' ? <Badge text={p.status === 'closed' ? 'Closed' : 'Awarded'} tone="accent" /> : null}</Row>
      <H2>{p.title}</H2>
      <Row><Stat label="Area" value={p.area} /><Stat label="Budget" value={budgetText(p.budget)} /><Stat label="Timeline" value={daysText(p.days)} /></Row>
      <Body muted>{p.description}</Body>
      <Card><Label muted>Permits & design scope</Label><Body>{[p.permit, p.design ? 'Includes interior design & lighting layout' : null].filter(Boolean).join('. ') || 'No permits or design work requested.'}</Body></Card>
      <Small muted>Posted {ago(p.created_at)}</Small>

      {p.awarded_to && (mine || p.awarded_to === profile!.id) ? <Button title="Open job & payments" onPress={() => router.push(`/job/${p.id}`)} /> : null}
      {isPro && !mine && p.status === 'open' ? (
        verification?.status === 'verified'
          ? <Button title={myQuote ? 'Update your quote' : 'Write a quote'} kind="accent" onPress={() => router.push(`/quote/${p.id}`)} />
          : <Notice text="Only verified contractors can quote. Send your licence and insurance from your dashboard." />
      ) : null}

      <Row style={{ justifyContent: 'space-between' }}><Title>{mine ? `Quotes (${quotes.length})` : myQuote ? 'Your quote' : ''}</Title>{mine && quotes.length > 1 ? <Small muted>Lowest first</Small> : null}</Row>
      {mine && quotes.length === 0 ? <Empty text="No quotes yet. Most projects get their first quote within a day. We will show them here as they arrive." /> : null}
      {quotes.map((q, i) => {
        const won = p.awarded_quote === q.id;
        return (
          <Card key={q.id} accent={won || pick?.id === q.id}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}><Title numberOfLines={1}>{q.pro?.company || q.pro?.name || 'Contractor'}</Title><Small muted>Verified · sent {ago(q.created_at)}{q.start_note ? ` · can start ${q.start_note}` : ''}</Small></View>
              {won ? <Badge text="Awarded" tone="dark" /> : i === 0 && quotes.length > 1 ? <Badge text="Lowest" tone="accent" /> : null}
            </Row>
            <Row><Stat label="Quote" value={aed(q.price)} /><Stat label="Timeline" value={`${q.days} days`} /><Stat label="Warranty" value={q.warranty} /></Row>
            <Body muted>{q.note}</Body>
            {mine ? (
              <Row>
                <Button title="Chat" kind="secondary" style={{ flex: 1 }} onPress={() => router.push(`/chat/${p.id}/${q.contractor_id}`)} />
                {waLink(q.pro?.mobile) ? <Button title="WhatsApp" kind="secondary" style={{ flex: 1 }} onPress={() => Linking.openURL(waLink(q.pro?.mobile)!)} /> : null}
                {p.status === 'open' ? <Button title="Accept" style={{ flex: 1 }} onPress={() => setPick(q)} /> : null}
              </Row>
            ) : q.contractor_id === profile!.id ? <Button title="Chat with client" kind="secondary" onPress={() => router.push(`/chat/${p.id}/${q.contractor_id}`)} /> : null}
            {pick?.id === q.id && p.status === 'open' ? (
              <View style={{ gap: 10 }}>
                <Body>Award to {q.pro?.company} for {aed(q.price)}? Other quotes close, and you fund the first milestone into escrow next.</Body>
                <SwipeButton label="Swipe to award" onConfirm={award} />
                <Button title="Cancel" kind="secondary" onPress={() => setPick(null)} />
              </View>
            ) : null}
          </Card>
        );
      })}
      {mine && p.status === 'open' ? <Button title="Close to new quotes" kind="secondary" onPress={close} /> : null}
    </Screen>
  );
}
