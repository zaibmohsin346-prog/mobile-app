import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { Small } from '@/components/ui';
import { useT } from '@/lib/theme';

/** Bar with only its top corners rounded, so it sits flat on the baseline. */
const topRounded = (x: number, y: number, w: number, h: number, r: number) => {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
};

/**
 * Single-series column chart. Tap a column to read its exact value; the
 * latest column is shown by default. One series, so no legend.
 */
export function BarChart({ data, format, height = 140, label }: {
  data: { label: string; value: number }[]; format: (n: number) => string; height?: number; label: string;
}) {
  const t = useT();
  const [w, setW] = useState(0);
  const lastWithValue = data.map((d) => d.value > 0).lastIndexOf(true);
  const [sel, setSel] = useState(lastWithValue >= 0 ? lastWithValue : data.length - 1);
  const total = data.reduce((a, d) => a + d.value, 0);
  // Data arrives after the first render: re-pick the default once it does.
  useEffect(() => { setSel(lastWithValue >= 0 ? lastWithValue : data.length - 1); }, [lastWithValue, data.length]);
  const max = Math.max(1, ...data.map((d) => d.value));
  const slot = w / Math.max(1, data.length);
  const bw = Math.min(28, slot * 0.5);
  const s = data[sel];
  const summary = `${label}: ` + data.map((d) => `${d.label} ${format(d.value)}`).join(', ');

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={summary}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <Small muted>Total {format(total)}</Small>
        <Small style={{ fontWeight: '700' }}>{s ? `${s.label}: ${format(s.value)}` : ''}</Small>
      </View>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height }}>
        {w > 0 ? (
          <Svg width={w} height={height}>
            {data.map((d, i) => {
              const h = d.value > 0 ? Math.max(4, (d.value / max) * (height - 4)) : 0;
              const x = i * slot + (slot - bw) / 2;
              return h ? <Path key={d.label} d={topRounded(x, height - h, bw, h, 4)} fill={i === sel ? t.primary : t.sub} opacity={i === sel ? 1 : 0.45} /> : null;
            })}
            <Line x1={0} x2={w} y1={height - 0.5} y2={height - 0.5} stroke={t.border} strokeWidth={1} />
          </Svg>
        ) : null}
        {/* Hit targets: the whole column, not just the bar. */}
        <View style={{ position: 'absolute', inset: 0, flexDirection: 'row' }}>
          {data.map((d, i) => (
            <Pressable key={d.label} style={{ flex: 1 }} onPress={() => setSel(i)} accessibilityLabel={`${d.label}, ${format(d.value)}`} />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginTop: 6 }}>
        {data.map((d, i) => (
          <Small key={d.label} muted={i !== sel} style={{ flex: 1, textAlign: 'center', fontWeight: i === sel ? '700' : '400' }}>{d.label}</Small>
        ))}
      </View>
    </View>
  );
}

/**
 * Proportion bar for the dark payment card: released, held in escrow, and the
 * rest as an unfilled track. Amounts are printed above it, so colour is never
 * the only cue. Colours are fixed for the green hero card (#2E4A28) used in both themes.
 */
export function EscrowBar({ total, released, escrow }: { total: number; released: number; escrow: number }) {
  const [w, setW] = useState(0);
  const H = 10, GAP = 2;
  const r = total ? Math.min(1, released / total) : 0;
  const e = total ? Math.min(1 - r, escrow / total) : 0;
  const rw = r * w, ew = e * w;
  const pct = (n: number) => Math.round(n * 100);
  return (
    <View accessible accessibilityRole="progressbar"
      accessibilityLabel={`${pct(r)}% released, ${pct(e)}% in escrow, ${pct(1 - r - e)}% not yet funded`}
      onLayout={(ev) => setW(ev.nativeEvent.layout.width)} style={{ gap: 8 }}>
      <View style={{ height: H, borderRadius: H / 2, backgroundColor: 'rgba(255,255,255,0.18)', overflow: 'hidden', flexDirection: 'row' }}>
        {rw > 0 ? <View style={{ width: Math.max(0, rw - (ew > 0 ? GAP : 0)), backgroundColor: '#FFFFFF', marginRight: ew > 0 ? GAP : 0 }} /> : null}
        {ew > 0 ? <View style={{ width: Math.max(0, ew - GAP), backgroundColor: '#A8CC6C', marginRight: GAP }} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: 14, flexWrap: 'wrap' }}>
        {[['#FFFFFF', `Released ${pct(r)}%`], ['#A8CC6C', `In escrow ${pct(e)}%`], ['transparent', `Not funded ${pct(1 - r - e)}%`]].map(([c, l]) => (
          <View key={l} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: c, borderWidth: c === 'transparent' ? 1 : 0, borderColor: '#C6D6B6' }} />
            <Small style={{ color: '#FFFFFF' }}>{l}</Small>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Buckets dated amounts into the last `n` months (oldest first). */
export function byMonth(items: { at: string | null; amount: number }[], n = 6) {
  const now = new Date();
  const out = Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString('en-GB', { month: 'short' }), value: 0 };
  });
  for (const it of items) {
    if (!it.at) continue;
    const d = new Date(it.at); const b = out.find((o) => o.key === `${d.getFullYear()}-${d.getMonth()}`);
    if (b) b.value += it.amount;
  }
  return out.map(({ label, value }) => ({ label, value }));
}

/** Counts dates into the last `n` weeks (oldest first), labelled by week start. */
export function byWeek(dates: string[], n = 8) {
  const start = new Date(); start.setHours(0, 0, 0, 0); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
  const out = Array.from({ length: n }, (_, i) => {
    const d = new Date(start); d.setDate(d.getDate() - 7 * (n - 1 - i));
    return { from: d.getTime(), label: `${d.getDate()}/${d.getMonth() + 1}`, value: 0 };
  });
  for (const s of dates) {
    const t = new Date(s).getTime();
    for (let i = out.length - 1; i >= 0; i--) if (t >= out[i].from) { if (i < out.length - 1 || t < out[i].from + 7 * 864e5) out[i].value++; break; }
  }
  return out.map(({ label, value }) => ({ label, value }));
}
