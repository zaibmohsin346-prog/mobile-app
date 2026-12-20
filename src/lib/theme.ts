import { useColorScheme } from 'react-native';

// BuildBid "Dusk" template: cool off-white + deep ocean teal + champagne gold (light),
// slate-navy + champagne gold (dark). `hero` is the teal feature card used in both modes.
const light = {
  bg: '#F1F3F3', surface: '#FFFFFF', muted: '#E6EAEB', border: '#D8DFE3',
  text: '#1E293B', sub: '#526071', primary: '#0F4C5C', onPrimary: '#FFFFFF',
  accent: '#E0C068', onAccent: '#1E293B', success: '#1F7A5C', error: '#B83D0B',
  hero: '#0F4C5C', onHero: '#FFFFFF', heroSub: '#B9D0D5',
};
const dark: typeof light = {
  bg: '#0F172A', surface: '#1E293B', muted: '#283548', border: '#334155',
  text: '#F1F3F3', sub: '#94A3B8', primary: '#E0C068', onPrimary: '#1E293B',
  accent: '#E0C068', onAccent: '#1E293B', success: '#3FA67F', error: '#F28B66',
  hero: '#0F4C5C', onHero: '#FFFFFF', heroSub: '#B9D0D5',
};
export type Palette = typeof light;
export const useT = (): Palette => (useColorScheme() === 'dark' ? dark : light);
export const R = { card: 24, field: 16, pill: 999 };
