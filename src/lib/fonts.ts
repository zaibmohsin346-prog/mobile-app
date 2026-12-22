import {
  PlusJakartaSans_400Regular, PlusJakartaSans_500Medium, PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold, PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';
import type { TextStyle } from 'react-native';

// Plus Jakarta Sans, loaded once in the root layout. Android ignores fontWeight
// for custom fonts, so each weight is its own family.
export const FONTS = {
  Jakarta400: PlusJakartaSans_400Regular, Jakarta500: PlusJakartaSans_500Medium, Jakarta600: PlusJakartaSans_600SemiBold,
  Jakarta700: PlusJakartaSans_700Bold, Jakarta800: PlusJakartaSans_800ExtraBold,
};
const pick = (w?: TextStyle['fontWeight']) => {
  const n = w === 'bold' ? 700 : Number(w) || 400;
  return n >= 800 ? 'Jakarta800' : n >= 700 ? 'Jakarta700' : n >= 600 ? 'Jakarta600' : n >= 500 ? 'Jakarta500' : 'Jakarta400';
};
/** Style that sets the Jakarta family matching the given weight. */
export const font = (w?: TextStyle['fontWeight']): TextStyle => ({ fontFamily: pick(w), fontWeight: 'normal' });
