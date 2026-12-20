import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Body, Button, Card, Chips, Display, Field, Label, Notice, Row, Screen, Small, StoredImage } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { pickPhotos } from '@/lib/files';
import { AREAS, PROP_TYPES, SERVICES } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';

const PERMITS = ['Dubai Municipality + Community NOC', 'Community developer NOC', 'Trakhees / DDA fit-out', 'Not sure — contractor to advise'];

export default function PostJob() {
  const { profile } = useAuth();
  const t = useT();
  const [f, setF] = useState({ title: '', service: SERVICES[0], area: AREAS[0], prop: 'Villa', budget: '', days: '', permit: PERMITS[3], design: false, desc: '' });
  const [photos, setPhotos] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');
  const set = (k: keyof typeof f) => (v: any) => setF((o) => ({ ...o, [k]: v }));

  const add = async () => {
    setUploading(true);
    try { const p = await pickPhotos('project-photos', profile!.id, 8 - photos.length); setPhotos((o) => [...o, ...p]); }
    catch { setErr('A photo could not be uploaded. Try again.'); }
    setUploading(false);
  };
  const publish = async () => {
    const budget = Number(f.budget), days = Number(f.days);
    const bad = profile!.role !== 'client' ? 'Switch to a client account to post projects.' : f.title.trim().length < 5 ? 'Give the project a short title.'
      : !(budget >= 100) ? 'Enter a budget of at least AED 100.' : !(days >= 1) ? 'Enter a timeline in days.' : f.desc.trim().length < 20 ? 'Describe the work in a sentence or two.' : '';
    if (bad) return setErr(bad);
    setBusy(true); setErr('');
    const { data, error } = await supabase.from('projects').insert({
      owner_id: profile!.id, title: f.title.trim(), service: f.service, area: f.area, prop_type: f.prop, budget, days,
      permit: f.permit, design: f.design, description: f.desc.trim(), photos,
    }).select('id').single();
    setBusy(false);
    if (error) return setErr(error.message);
    setF((o) => ({ ...o, title: '', budget: '', days: '', desc: '' })); setPhotos([]);
    router.push(`/project/${data.id}`);
  };

  return (
    <Screen>
      <Display>Post a project</Display>
      <Body muted>Under three minutes. Only verified contractors in your trade and area can quote.</Body>
      <Field label="Project title" value={f.title} onChangeText={set('title')} placeholder="Full kitchen & island remodel" />
      <Label muted>Service</Label><Chips items={SERVICES} value={[f.service]} onChange={(v) => set('service')(v[0])} />
      <Label muted>Area</Label><Chips items={AREAS} value={[f.area]} onChange={(v) => set('area')(v[0])} />
      <Label muted>Property</Label><Chips items={PROP_TYPES} value={[f.prop]} onChange={(v) => set('prop')(v[0])} />
      <Row>
        <View style={{ flex: 1 }}><Field label="Budget (AED)" value={f.budget} onChangeText={set('budget')} keyboardType="number-pad" placeholder="85000" /></View>
        <View style={{ flex: 1 }}><Field label="Timeline (days)" value={f.days} onChangeText={set('days')} keyboardType="number-pad" placeholder="45" /></View>
      </Row>
      <Label muted>Permits</Label><Chips items={PERMITS} value={[f.permit]} onChange={(v) => set('permit')(v[0])} />
      <Row style={{ justifyContent: 'space-between' }}><Body>Include interior design & lighting</Body><Switch value={f.design} onValueChange={set('design')} trackColor={{ true: t.accent }} /></Row>
      <Field label="Description" value={f.desc} onChangeText={set('desc')} multiline placeholder="What needs doing, current condition, finishes you like, access times…" />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '600' }}>Photos ({photos.length}/8)</Body><Small muted>Helps contractors quote accurately</Small></Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((p) => (
            <Pressable key={p} onPress={() => setPhotos((o) => o.filter((x) => x !== p))} accessibilityLabel="Remove photo">
              <StoredImage bucket="project-photos" path={p} style={{ width: 76, height: 76 }} />
            </Pressable>
          ))}
        </View>
        {photos.length < 8 ? <Button title="Add photos" kind="secondary" onPress={add} busy={uploading} /> : null}
        {photos.length ? <Small muted>Tap a photo to remove it.</Small> : null}
      </Card>
      {err ? <Notice tone="error" text={err} /> : null}
      <Button title="Publish project" onPress={publish} busy={busy} />
    </Screen>
  );
}
