import { useState } from 'react';
import { KeyboardAvoidingView, Platform, View } from 'react-native';
import { Body, Button, Card, Display, Field, Label, Notice, Row, Screen, Small } from '@/components/ui';
import { supabase } from '@/lib/supabase';

// Email one-time code: no passwords to forget. (Turn on "Email OTP" in Supabase Auth.)
export default function SignIn() {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [pwMode, setPwMode] = useState(false); // for accounts given a password, e.g. app review
  const [password, setPassword] = useState('');
  const passwordSignIn = async () => {
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    setBusy(false);
    if (error) setErr('Email or password is wrong.');
  };

  const send = async () => {
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) return setErr('Enter a valid email address.');
    setBusy(true); setErr('');
    const { error } = await supabase.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
    setBusy(false);
    if (error) return setErr(error.message);
    setSent(true);
  };
  const verify = async () => {
    setBusy(true); setErr('');
    const { error } = await supabase.auth.verifyOtp({ email: email.trim().toLowerCase(), token: code.trim(), type: 'email' });
    setBusy(false);
    if (error) setErr('That code did not work. Check it, or send a new one.');
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen>
        <View style={{ height: 24 }} />
        <Label muted>Pre-qualified UAE contracting & fit-out</Label>
        <Display>Build your space{'\n'}with confidence.</Display>
        <Body muted>Post once, compare written quotes from verified contractors, and pay by stage through escrow.</Body>
        <Row>
          {[['< 30%', 'Pass vetting'], ['100%', 'Licensed & insured'], ['Escrow', 'Stage payouts']].map(([a, b]) => (
            <View key={b} style={{ flex: 1 }}><Body style={{ fontWeight: '700' }}>{a}</Body><Small muted>{b}</Small></View>
          ))}
        </Row>
        <Card>
          {pwMode ? (
            <>
              <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" />
              <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" />
              <Button title="Sign in" onPress={passwordSignIn} busy={busy} disabled={!email.trim() || !password} />
            </>
          ) : !sent ? (
            <>
              <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" placeholder="you@company.ae" />
              <Button title="Send sign-in code" onPress={send} busy={busy} />
            </>
          ) : (
            <>
              <Body>We sent a 6-digit code to {email.trim()}.</Body>
              <Field label="Code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" maxLength={8} placeholder="123456" />
              <Button title="Sign in" onPress={verify} busy={busy} disabled={code.trim().length < 6} />
              <Button title="Use a different email" kind="secondary" onPress={() => { setSent(false); setCode(''); }} />
            </>
          )}
          <Button kind="secondary" title={pwMode ? 'Use an email code instead' : 'Sign in with a password'} onPress={() => { setPwMode(!pwMode); setErr(''); }} />
          {err ? <Notice tone="error" text={err} /> : null}
        </Card>
      </Screen>
    </KeyboardAvoidingView>
  );
}
