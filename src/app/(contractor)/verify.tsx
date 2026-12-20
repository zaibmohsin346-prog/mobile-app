import { useState } from 'react';
import { Body, Button, Card, Chips, Display, Field, Label, Notice, Row, Screen, Small, StoredImage } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { AREAS, TRADES, UAE_MOBILE } from '@/lib/format';
import { pickDocument, pickPhotos } from '@/lib/files';
import { supabase } from '@/lib/supabase';

const DOCS = [['licence', 'Trade licence'], ['insurance', 'Insurance certificate'], ['emirates_id', 'Emirates ID (owner)']] as const;

export default function Verify() {
  const { profile, verification: v, refresh } = useAuth();
  const [company, setCompany] = useState(v?.company ?? profile?.company ?? '');
  const [licence, setLicence] = useState(v?.licence ?? profile?.licence ?? '');
  const [mobile, setMobile] = useState(v?.mobile ?? profile?.mobile ?? '');
  const [trades, setTrades] = useState<string[]>(v?.trades ?? profile?.trades ?? []);
  const [areas, setAreas] = useState<string[]>(v?.areas ?? profile?.areas ?? []);
  const [docs, setDocs] = useState<Record<string, string>>(v?.docs ?? {});
  const [names, setNames] = useState<Record<string, string>>({});
  const [photos, setPhotos] = useState<string[]>(profile?.work_photos ?? []);
  const [busy, setBusy] = useState(''); const [err, setErr] = useState(''); const [ok, setOk] = useState('');

  const addDoc = async (k: string) => {
    setBusy(k); setErr('');
    try { const r = await pickDocument(profile!.id); if (r) { setDocs((d) => ({ ...d, [k]: r.path })); setNames((n) => ({ ...n, [k]: r.name })); } }
    catch (e: any) { setErr('Upload failed: ' + e.message); } finally { setBusy(''); }
  };
  const addPhotos = async () => {
    setBusy('photos'); setErr('');
    try { const p = await pickPhotos('work-photos', profile!.id, 8 - photos.length); setPhotos((o) => [...o, ...p].slice(0, 8)); }
    catch (e: any) { setErr('Upload failed: ' + e.message); } finally { setBusy(''); }
  };
  const submit = async () => {
    const m = mobile.replace(/\s+/g, '');
    const bad = !company.trim() ? 'Enter your company name.' : !licence.trim() ? 'Enter your trade licence number.' : !UAE_MOBILE.test(m) ? 'Enter a UAE mobile.'
      : !trades.length ? 'Pick at least one trade.' : !areas.length ? 'Pick the areas you cover.' : !docs.licence || !docs.insurance ? 'Add your trade licence and insurance documents.' : '';
    if (bad) return setErr(bad);
    setBusy('submit'); setErr('');
    const { error } = await supabase.from('verifications').upsert({ contractor_id: profile!.id, company: company.trim(), licence: licence.trim(), mobile: m, trades, areas, docs, status: 'pending', submitted_at: new Date().toISOString() });
    if (!error) await supabase.from('profiles').update({ company: company.trim(), licence: licence.trim(), trades, areas, work_photos: photos }).eq('id', profile!.id);
    setBusy('');
    if (error) return setErr(error.message);
    await refresh(); setOk('Sent. Our team usually reviews documents within one working day.');
  };

  return (
    <Screen>
      <Display>Verification</Display>
      {v?.status === 'verified' ? <Notice text="You are verified. Clients see a verified badge on your quotes. Changing details sends them for review again." />
        : v?.status === 'pending' ? <Notice text="In review. You will be able to quote as soon as we approve your documents." />
        : v?.status === 'rejected' ? <Notice tone="error" text={`Not approved${v.note ? ': ' + v.note : ''}. Fix the details below and send again.`} />
        : <Body muted>Clients only see quotes from checked companies. Send your documents once and you are set.</Body>}
      <Card>
        <Field label="Company name" value={company} onChangeText={setCompany} />
        <Field label="Trade licence number" value={licence} onChangeText={setLicence} autoCapitalize="characters" />
        <Field label="Business mobile" value={mobile} onChangeText={setMobile} keyboardType="phone-pad" />
      </Card>
      <Label>Trades</Label><Chips multi items={TRADES} value={trades} onChange={setTrades} />
      <Label>Areas you cover</Label><Chips multi items={AREAS} value={areas} onChange={setAreas} />
      <Label>Documents (PDF or photo, private to our team)</Label>
      {DOCS.map(([k, label]) => (
        <Card key={k}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Body style={{ flex: 1 }}>{label}{k === 'emirates_id' ? ' (optional)' : ''}{'\n'}<Small muted>{docs[k] ? names[k] ?? 'Uploaded' : 'Not added'}</Small></Body>
            <Button kind={docs[k] ? 'secondary' : 'accent'} title={docs[k] ? 'Replace' : 'Add'} busy={busy === k} onPress={() => addDoc(k)} />
          </Row>
        </Card>
      ))}
      <Label>Past work ({photos.length}/8)</Label>
      <Row style={{ flexWrap: 'wrap' }}>
        {photos.map((p) => <StoredImage key={p} bucket="work-photos" path={p} style={{ width: 96, height: 96 }} />)}
      </Row>
      {photos.length < 8 ? <Button kind="secondary" title="Add work photos" busy={busy === 'photos'} onPress={addPhotos} /> : null}
      {err ? <Notice tone="error" text={err} /> : null}
      {ok ? <Notice text={ok} /> : null}
      <Button title={v ? 'Send for review again' : 'Send for review'} busy={busy === 'submit'} onPress={submit} />
    </Screen>
  );
}
