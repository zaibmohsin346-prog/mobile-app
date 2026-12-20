import { useColorScheme } from 'react-native';

const light = {
  bg: '#E9E6DE', surface: '#F6F4EF', muted: '#DCD6CB', border: '#D6D1C6',
  text: '#1C1C1C', sub: '#5E5A53', primary: '#1C1C1C', onPrimary: '#FFFFFF',
  accent: '#E8F03C', onAccent: '#1C1C1C', success: '#2F6B4F', error: '#B83D0B',
};
const dark: typeof light = {
  bg: '#151515', surface: '#232323', muted: '#2E2E2E', border: '#333333',
  text: '#F4F2EC', sub: '#A8A49C', primary: '#E8F03C', onPrimary: '#1C1C1C',
  accent: '#E8F03C', onAccent: '#1C1C1C', success: '#4E9C77', error: '#F28B66',
};
export type Palette = typeof light;
export const useT = (): Palette => (useColorScheme() === 'dark' ? dark : light);
export const R = { card: 24, field: 16, pill: 999 };
