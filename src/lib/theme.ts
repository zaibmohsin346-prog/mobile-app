import { useColorScheme } from 'react-native';

// "Forest" look: soft sage-grey background, white cards, black pill buttons,
// deep forest-green feature cards and fresh green highlights.
const light = {
  bg: '#E6E9E4', surface: '#FFFFFF', muted: '#F0F2EE', border: '#DCE1D8',
  text: '#111511', sub: '#5E665C', primary: '#111511', onPrimary: '#FFFFFF',
  accent: '#3E6B34', onAccent: '#FFFFFF', success: '#2F7A3A', error: '#B83D0B',
  hero: '#2E4A28', onHero: '#FFFFFF', heroSub: '#C6D6B6',
};
const dark: typeof light = {
  bg: '#0E130E', surface: '#192119', muted: '#232D22', border: '#2C382B',
  text: '#F1F4EE', sub: '#A3AE9F', primary: '#FFFFFF', onPrimary: '#111511',
  accent: '#93BE63', onAccent: '#111511', success: '#6CC07A', error: '#F28B66',
  hero: '#2E4A28', onHero: '#FFFFFF', heroSub: '#C6D6B6',
};
export type Palette = typeof light;
export const useT = (): Palette => (useColorScheme() === 'dark' ? dark : light);
export const R = { card: 28, field: 18, pill: 999 };
