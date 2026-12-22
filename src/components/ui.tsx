import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useRef, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Animated, PanResponder, Pressable, RefreshControl, ScrollView, StyleSheet, Text as RNText,
  TextInput, View, type TextInputProps, type TextStyle, type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSignedUrl } from '@/lib/files';
import { font } from '@/lib/fonts';
import { R, useT } from '@/lib/theme';

type TextProps = { children: ReactNode; style?: TextStyle | TextStyle[]; numberOfLines?: number; muted?: boolean };
const make = (base: TextStyle) => ({ children, style, numberOfLines, muted }: TextProps) => {
  const t = useT();
  const flat = StyleSheet.flatten([base, style as TextStyle]);
  return <RNText numberOfLines={numberOfLines} style={[{ color: muted ? t.sub : t.text }, flat, font(flat?.fontWeight)]}>{children}</RNText>;
};
export const Display = make({ fontSize: 34, lineHeight: 38, fontWeight: '800', letterSpacing: -1 });
export const H2 = make({ fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.5 });
export const Title = make({ fontSize: 17, lineHeight: 22, fontWeight: '600', letterSpacing: -0.2 });
export const Body = make({ fontSize: 15, lineHeight: 22 });
export const Small = make({ fontSize: 13, lineHeight: 18 });
export const Label = make({ fontSize: 12, lineHeight: 16, fontWeight: '600', letterSpacing: 0.3, textTransform: 'uppercase' });

/** Scrollable screen with safe-area padding and optional pull-to-refresh. */
export function Screen({ children, onRefresh, scroll = true, edges = ['top'] }: {
  children: ReactNode; onRefresh?: () => Promise<unknown>; scroll?: boolean; edges?: ('top' | 'bottom')[];
}) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const pull = onRefresh ? async () => { setBusy(true); try { await onRefresh(); } finally { setBusy(false); } } : undefined;
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: t.bg }}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 48 }} keyboardShouldPersistTaps="handled"
          refreshControl={pull ? <RefreshControl refreshing={busy} onRefresh={pull} /> : undefined}>
          {children}
        </ScrollView>
      ) : <View style={{ flex: 1 }}>{children}</View>}
    </SafeAreaView>
  );
}

export function Card({ children, style, onPress, accent }: { children: ReactNode; style?: ViewStyle; onPress?: () => void; accent?: boolean }) {
  const t = useT();
  const s: ViewStyle = { backgroundColor: t.surface, borderRadius: R.card, padding: 16, gap: 12, borderWidth: accent ? 2 : 0, borderColor: t.accent,
    shadowColor: '#1B2A18', shadowOpacity: 0.08, shadowRadius: 18, shadowOffset: { width: 0, height: 6 }, elevation: 2 };
  return onPress ? <Pressable onPress={onPress} style={({ pressed }) => [s, style, pressed && { opacity: 0.85 }]}>{children}</Pressable> : <View style={[s, style]}>{children}</View>;
}

export function Button({ title, onPress, kind = 'primary', busy, disabled, icon, style }: {
  title: string; onPress: () => void; kind?: 'primary' | 'secondary' | 'accent' | 'danger'; busy?: boolean; disabled?: boolean; icon?: string; style?: ViewStyle;
}) {
  const t = useT();
  const bg = { primary: t.primary, secondary: t.muted, accent: t.accent, danger: t.error }[kind];
  const fg = { primary: t.onPrimary, secondary: t.text, accent: t.onAccent, danger: '#fff' }[kind];
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: disabled || busy }} disabled={disabled || busy} onPress={onPress}
      style={({ pressed }) => [{ minHeight: 52, borderRadius: R.pill, backgroundColor: bg, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20, flexDirection: 'row', gap: 8, opacity: disabled ? 0.45 : pressed ? 0.85 : 1 }, style]}>
      {busy ? <ActivityIndicator color={fg} /> : <RNText style={[{ color: fg, fontSize: 15, fontWeight: '600' }, font('600')]}>{icon ? icon + '  ' : ''}{title}</RNText>}
    </Pressable>
  );
}

export function Field({ label, error, ...p }: TextInputProps & { label: string; error?: string }) {
  const t = useT();
  return (
    <View style={{ gap: 6 }}>
      <Small style={{ fontWeight: '600' }}>{label}</Small>
      <TextInput placeholderTextColor={t.sub} {...p}
        style={[{ minHeight: 52, borderRadius: R.pill, borderWidth: error ? 1 : 0, borderColor: t.error, backgroundColor: t.surface, color: t.text, paddingHorizontal: 16, fontSize: 16, ...font('400') },
          p.multiline && { minHeight: 110, borderRadius: R.field, paddingTop: 14, textAlignVertical: 'top' }, p.style as TextStyle]} />
      {error ? <Small style={{ color: t.error }}>{error}</Small> : null}
    </View>
  );
}

export function Chips({ items, value, onChange, multi }: { items: string[]; value: string[]; onChange: (v: string[]) => void; multi?: boolean }) {
  const t = useT();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {items.map((i) => {
        const on = value.includes(i);
        return (
          <Pressable key={i} accessibilityRole="button" accessibilityState={{ selected: on }}
            onPress={() => onChange(multi ? (on ? value.filter((x) => x !== i) : [...value, i]) : [i])}
            style={{ minHeight: 40, paddingHorizontal: 16, borderRadius: R.pill, justifyContent: 'center', backgroundColor: on ? t.primary : t.surface, borderWidth: 0 }}>
            <RNText style={[{ color: on ? t.onPrimary : t.text, fontSize: 14, fontWeight: '500' }, font('500')]}>{i}</RNText>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Badge({ text, tone = 'muted' }: { text: string; tone?: 'muted' | 'accent' | 'success' | 'error' | 'dark' }) {
  const t = useT();
  const [bg, fg] = { muted: [t.muted, t.text], accent: [t.accent, t.onAccent], success: [t.success, '#fff'], error: [t.error, '#fff'], dark: [t.text, t.bg] }[tone];
  return <View style={{ backgroundColor: bg, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 5, alignSelf: 'flex-start' }}><RNText style={[{ color: fg, fontSize: 12, fontWeight: '600' }, font('600')]}>{text}</RNText></View>;
}

export function Stat({ label, value }: { label: string; value: string }) {
  return <View style={{ flex: 1, gap: 2 }}><Small muted>{label}</Small><Title style={{ fontVariant: ['tabular-nums'] }}>{value}</Title></View>;
}

export function Row({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[{ flexDirection: 'row', alignItems: 'center', gap: 12 }, style]}>{children}</View>;
}

export const Notice = ({ text, tone = 'accent' }: { text: string; tone?: 'accent' | 'error' }) => {
  const t = useT();
  return <View style={{ borderRadius: R.field, padding: 14, borderWidth: 1, borderColor: tone === 'error' ? t.error : t.text, backgroundColor: t.surface }}><Body style={tone === 'error' ? { color: t.error } : undefined}>{text}</Body></View>;
};

export const Empty = ({ text }: { text: string }) => {
  const t = useT();
  return <View style={{ borderRadius: R.card, padding: 20, borderWidth: 1, borderStyle: 'dashed', borderColor: t.border }}><Body muted>{text}</Body></View>;
};

export const Loading = () => <View style={{ padding: 40, alignItems: 'center' }}><ActivityIndicator /></View>;

/** "Hi, name / Welcome back" with a round initials avatar and a round bell. */
export function Greeting({ name, sub = 'Welcome back', onBell }: { name: string; sub?: string; onBell?: () => void }) {
  const t = useT();
  const ini = (name || 'B L').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  return (
    <Row style={{ justifyContent: 'space-between' }}>
      <Pressable onPress={() => router.push('/account')} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 }} accessibilityRole="button" accessibilityLabel="Account">
        <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center' }}>
          <RNText style={[{ color: t.onAccent, fontWeight: '700', fontSize: 17 }, font('700')]}>{ini}</RNText>
        </View>
        <View style={{ flexShrink: 1 }}><Title numberOfLines={1}>Hi, {name.split(' ')[0]}</Title><Small muted>{sub}</Small></View>
      </Pressable>
      {onBell ? (
        <Pressable onPress={onBell} accessibilityRole="button" accessibilityLabel="Updates"
          style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: t.surface, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}>
          <RNText style={[{ fontSize: 20 }, font('400')]}>🔔</RNText>
        </Pressable>
      ) : null}
    </Row>
  );
}

/** Dark pill with a yellow knob: drag to the end to confirm. Long-press the knob is an accessible fallback. */
export function SwipeButton({ label, onConfirm }: { label: string; onConfirm: () => Promise<boolean | void> }) {
  const t = useT();
  const x = useRef(new Animated.Value(0)).current;
  const [w, setW] = useState(0);
  const [busy, setBusy] = useState(false);
  const max = Math.max(0, w - 64);
  const reset = () => Animated.spring(x, { toValue: 0, useNativeDriver: false }).start();
  const fire = async () => {
    setBusy(true);
    Animated.timing(x, { toValue: max, duration: 120, useNativeDriver: false }).start();
    try { const ok = await onConfirm(); if (ok === false) reset(); } catch { reset(); } finally { setBusy(false); }
  };
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onPanResponderMove: (_e, g) => x.setValue(Math.max(0, Math.min(g.dx, maxRef.current))),
    onPanResponderRelease: (_e, g) => (g.dx > maxRef.current * 0.85 ? fireRef.current() : reset()),
  })).current;
  const maxRef = useRef(max); maxRef.current = max;
  const fireRef = useRef(fire); fireRef.current = fire;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityRole="button" accessibilityLabel={label}
      accessibilityHint="Swipe right, or double tap and hold" onAccessibilityAction={() => fire()} accessibilityActions={[{ name: 'activate' }]}
      style={{ height: 64, borderRadius: R.pill, backgroundColor: t.text, justifyContent: 'center' }}>
      <Animated.Text style={{ position: 'absolute', alignSelf: 'center', color: t.bg, fontSize: 16, fontWeight: '600', opacity: x.interpolate({ inputRange: [0, Math.max(1, max)], outputRange: [1, 0] }) }}>
        {label}  ›››
      </Animated.Text>
      <Animated.View {...pan.panHandlers} style={{ position: 'absolute', left: 6, width: 52, height: 52, borderRadius: 26, backgroundColor: t.accent, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: x }] }}>
        {busy ? <ActivityIndicator color={t.onAccent} /> : <Pressable onLongPress={fire} hitSlop={8}><RNText style={[{ fontSize: 22, color: t.onAccent }, font('400')]}>›</RNText></Pressable>}
      </Animated.View>
    </View>
  );
}

/** Image from a private storage bucket. */
export function StoredImage({ bucket, path, style }: { bucket: string; path?: string | null; style?: object }) {
  const t = useT();
  const url = useSignedUrl(bucket, path);
  return <Image source={url ? { uri: url } : undefined} style={[{ backgroundColor: t.muted, borderRadius: 18 }, style]} contentFit="cover" transition={150} />;
}

export const styles = StyleSheet.create({ grow: { flex: 1 } });
