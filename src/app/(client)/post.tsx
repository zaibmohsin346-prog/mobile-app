import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body, Button, Card, Display, Field, Label, Notice, Row, Screen, Small, StoredImage } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { pickPhotos } from '@/lib/files';
import { AREAS } from '@/lib/format';
import { supabase } from '@/lib/supabase';
import { useT } from '@/lib/theme';

type Icon = keyof typeof Ionicons.glyphMap;
// Big photo cards for the most common jobs, so clients just tap a picture.
const PHOTOS: { name: string; img: number }[] = [
  { name: 'Kitchen renovation', img: require('../../../assets/services/kitchen.jpg') },
  { name: 'Bathroom renovation', img: require('../../../assets/services/bath.jpg') },
  { name: 'Full home renovation', img: require('../../../assets/services/living.jpg') },
  { name: 'Interior design & lighting', img: require('../../../assets/services/lobby.jpg') },
  { name: 'Office & commercial fit-out', img: require('../../../assets/services/office.jpg') },
  { name: 'Pergolas & shades', img: require('../../../assets/services/pergola.jpg') },
];
// The most asked-for jobs first, each with a picture-like icon.
const TILES: { name: string; icon: Icon }[] = [
  { name: 'Kitchen renovation', icon: 'restaurant-outline' },
  { name: 'Bathroom renovation', icon: 'water-outline' },
  { name: 'Full home renovation', icon: 'home-outline' },
  { name: 'Painting', icon: 'color-palette-outline' },
  { name: 'AC / MEP', icon: 'snow-outline' },
  { name: 'Plumbing', icon: 'construct-outline' },
  { name: 'Electrical', icon: 'flash-outline' },
  { name: 'Joinery & carpentry', icon: 'hammer-outline' },
  { name: 'Interior design & lighting', icon: 'bulb-outline' },
  { name: 'Office & commercial fit-out', icon: 'business-outline' },
  { name: 'Landscaping', icon: 'leaf-outline' },
  { name: 'Swimming pools', icon: 'water' },
  { name: 'Smart home upgrades', icon: 'phone-portrait-outline' },
  { name: 'Annual maintenance', icon: 'calendar-outline' },
  { name: 'Pergolas & shades', icon: 'umbrella-outline' },
  { name: 'Facade & cladding', icon: 'grid-outline' },
];
// Drawn pictures of the same room in each style, so clients show what they like.
const STYLES: { name: string; img: number }[] = [
  { name: 'Modern', img: require('../../../assets/styles/modern.jpg') },
  { name: 'Classic', img: require('../../../assets/styles/classic.jpg') },
  { name: 'Arabic majlis', img: require('../../../assets/styles/arabic.jpg') },
  { name: 'Minimal', img: require('../../../assets/styles/minimal.jpg') },
  { name: 'Industrial', img: require('../../../assets/styles/industrial.jpg') },
  { name: 'Scandinavian', img: require('../../../assets/styles/scandi.jpg') },
];
const BUDGETS: { label: string; value: number }[] = [
  { label: 'Under AED 5,000', value: 5000 },
  { label: 'AED 5,000 – 20,000', value: 20000 },
  { label: 'AED 20,000 – 50,000', value: 50000 },
  { label: 'AED 50,000 – 150,000', value: 150000 },
  { label: 'Over AED 150,000', value: 300000 },
];
const TIMES: { label: string; days: number }[] = [
  { label: 'As soon as possible', days: 14 },
  { label: 'Within a month', days: 30 },
  { label: 'In 1–3 months', days: 90 },
  { label: "I'm flexible", days: 120 },
];

const PROPS: { label: string; icon: Icon }[] = [
  { label: 'Villa', icon: 'home' }, { label: 'Apartment', icon: 'business' }, { label: 'Office', icon: 'briefcase' },
  { label: 'Hotel', icon: 'bed' }, { label: 'Retail', icon: 'storefront' },
];
const BUDGET_ICONS: Icon[] = ['wallet-outline', 'cash-outline', 'cash', 'diamond-outline', 'diamond'];
const TIME_ICONS: Icon[] = ['flash', 'calendar', 'calendar-outline', 'time-outline'];

// A grid of big tappable picture cards. The chosen one gets a gold border and tick.
function Pick({ items, value, onPick, cols = 2 }: { items: { label: string; icon: Icon; sub?: string }[]; value: string; onPick: (v: string) => void; cols?: number }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {items.map((it) => {
        const on = it.label === value;
        return (
          <Pressable key={it.label} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onPick(it.label)}
            style={({ pressed }) => ({ width: cols === 3 ? '31%' : '48%', minHeight: cols === 3 ? 96 : 112, padding: 12, borderRadius: 18, gap: 8,
              alignItems: 'center', justifyContent: 'center', backgroundColor: on ? t.muted : t.surface,
              borderWidth: on ? 2.5 : 1, borderColor: on ? t.accent : t.border, opacity: pressed ? 0.75 : 1 })}>
            {on ? <Ionicons name="checkmark-circle" size={20} color={t.accent} style={{ position: 'absolute', top: 8, right: 8 }} /> : null}
            <Ionicons name={it.icon} size={cols === 3 ? 28 : 34} color={t.accent} />
            <Text style={{ color: t.text, fontSize: cols === 3 ? 13 : 14, fontWeight: '700', textAlign: 'center' }} numberOfLines={2}>{it.label}</Text>
            {it.sub ? <Text style={{ color: t.sub, fontSize: 12, textAlign: 'center' }}>{it.sub}</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function PostJob() {
  const { profile } = useAuth();
  const t = useT();
  const [step, setStep] = useState(1);
  const [service, setService] = useState('');
  const [style, setStyle] = useState('');
  const [area, setArea] = useState(AREAS[0]);
  const [prop, setProp] = useState('Villa');
  const [note, setNote] = useState('');
  const [photos, setPhotos] = useState<string[]>([]);
  const [budget, setBudget] = useState('');
  const [time, setTime] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState('');

  const reset = () => { setStep(1); setService(''); setStyle(''); setNote(''); setPhotos([]); setBudget(''); setTime(''); setErr(''); };

  const add = async () => {
    setUploading(true);
    try { const p = await pickPhotos('project-photos', profile!.id, 8 - photos.length); setPhotos((o) => [...o, ...p]); }
    catch { setErr('A photo could not be uploaded. Try again.'); }
    setUploading(false);
  };

  const publish = async () => {
    if (profile!.role !== 'client') return setErr('Switch to a client account to post projects.');
    if (!budget || !time) return setErr('Pick a budget and when you need it.');
    const b = BUDGETS.find((x) => x.label === budget)!, d = TIMES.find((x) => x.label === time)!;
    const extra = note.trim();
    const description = `${service} for a ${prop.toLowerCase()} in ${area}. Budget ${budget}, ${time.toLowerCase()}.` + (style ? ` Style: ${style}.` : '') + (extra ? `\n\n${extra}` : '');
    setBusy(true); setErr('');
    const { data, error } = await supabase.from('projects').insert({
      owner_id: profile!.id, title: `${service} – ${area}`.slice(0, 120), service, area, prop_type: prop,
      budget: b.value, days: d.days, permit: 'Not sure — contractor to advise', design: service.startsWith('Interior'),
      description, photos,
    }).select('id').single();
    setBusy(false);
    if (error) return setErr(error.message);
    reset();
    router.push(`/project/${data.id}`);
  };

  const Steps = () => (
    <Row style={{ gap: 6 }}>
      {[1, 2, 3, 4].map((n) => <View key={n} style={{ flex: 1, height: 5, borderRadius: 3, backgroundColor: n <= step ? t.accent : t.muted }} />)}
    </Row>
  );
  const Back = () => (
    <Pressable onPress={() => { setErr(''); setStep(step - 1); }} accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
      <Ionicons name="chevron-back" size={18} color={t.sub} /><Small muted>Back</Small>
    </Pressable>
  );

  if (step === 1) return (
    <Screen>
      <Steps />
      <Display>What do you need?</Display>
      <Body muted>Tap a picture.</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {PHOTOS.map((s) => (
          <Pressable key={s.name} accessibilityRole="button" accessibilityLabel={s.name} onPress={() => { setService(s.name); setStep(2); }}
            style={({ pressed }) => ({ width: '48%', height: 150, borderRadius: 18, overflow: 'hidden', opacity: pressed ? 0.8 : 1 })}>
            <Image source={s.img} contentFit="cover" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 10, backgroundColor: 'rgba(15,23,42,0.62)' }}>
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }} numberOfLines={2}>{s.name}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      <Label muted>More services</Label>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {TILES.filter((x) => !PHOTOS.some((p) => p.name === x.name)).map((s) => (
          <Pressable key={s.name} accessibilityRole="button" onPress={() => { setService(s.name); setStep(2); }}
            style={({ pressed }) => ({ width: '31%', minHeight: 92, padding: 10, borderRadius: 16, gap: 8, alignItems: 'center', justifyContent: 'center',
              backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, opacity: pressed ? 0.7 : 1 })}>
            <Ionicons name={s.icon} size={26} color={t.accent} />
            <Text style={{ color: t.text, fontSize: 12, fontWeight: '600', textAlign: 'center' }} numberOfLines={2}>{s.name}</Text>
          </Pressable>
        ))}
      </View>
    </Screen>
  );

  if (step === 2) return (
    <Screen>
      <Steps /><Back />
      <Display>Which style do you like?</Display>
      <Body muted>Tap a picture. Contractors will see your choice.</Body>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {STYLES.map((s) => (
          <Pressable key={s.name} accessibilityRole="button" accessibilityLabel={s.name} onPress={() => { setStyle(s.name); setStep(3); }}
            style={({ pressed }) => ({ width: '48%', aspectRatio: 4 / 3, borderRadius: 18, overflow: 'hidden', opacity: pressed ? 0.8 : 1,
              borderWidth: style === s.name ? 3 : 0, borderColor: t.accent })}>
            <Image source={s.img} contentFit="cover" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, padding: 8, backgroundColor: 'rgba(15,23,42,0.62)' }}>
              <Text style={{ color: '#fff', fontSize: 14, fontWeight: '700' }}>{s.name}</Text>
            </View>
          </Pressable>
        ))}
      </View>
      <Button title="Not sure — skip" kind="secondary" onPress={() => { setStyle(''); setStep(3); }} />
    </Screen>
  );

  if (step === 3) return (
    <Screen>
      <Steps /><Back />
      <Display>Where is it?</Display>
      <Body muted>{service} · tap a picture</Body>
      <Label muted>Type of place</Label>
      <Pick items={PROPS} value={prop} onPick={setProp} cols={3} />
      <Label muted>Area</Label>
      <Pick items={AREAS.map((a) => ({ label: a, icon: 'location' as Icon }))} value={area} onPick={setArea} cols={3} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><Body style={{ fontWeight: '600' }}>Photos (optional)</Body><Small muted>{photos.length}/8</Small></Row>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {photos.map((p) => (
            <Pressable key={p} onPress={() => setPhotos((o) => o.filter((x) => x !== p))} accessibilityLabel="Remove photo">
              <StoredImage bucket="project-photos" path={p} style={{ width: 76, height: 76 }} />
            </Pressable>
          ))}
        </View>
        {photos.length < 8 ? <Pressable onPress={add} disabled={uploading} accessibilityRole="button"
          style={{ height: 96, borderRadius: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: t.accent, alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <Ionicons name="camera" size={32} color={t.accent} />
          <Text style={{ color: t.text, fontWeight: '700' }}>{uploading ? 'Uploading…' : 'Add photos of the space'}</Text>
        </Pressable> : null}
      </Card>
      {err ? <Notice tone="error" text={err} /> : null}
      <Button title="Next" onPress={() => { setErr(''); setStep(4); }} />
    </Screen>
  );

  return (
    <Screen>
      <Steps /><Back />
      <Display>Budget and timing</Display>
      <Body muted>Tap a picture. A rough idea is fine.</Body>
      <Label muted>Budget</Label>
      <Pick items={BUDGETS.map((b, i) => ({ label: b.label, icon: BUDGET_ICONS[i] }))} value={budget} onPick={setBudget} />
      <Label muted>When?</Label>
      <Pick items={TIMES.map((x, i) => ({ label: x.label, icon: TIME_ICONS[i] }))} value={time} onPick={setTime} />
      <Field label="Anything else? (optional)" value={note} onChangeText={setNote} multiline placeholder="e.g. Replace tiles and fix the shower" />
      {err ? <Notice tone="error" text={err} /> : null}
      <Button title="Post my project" onPress={publish} busy={busy} disabled={!budget || !time} />
    </Screen>
  );
}
