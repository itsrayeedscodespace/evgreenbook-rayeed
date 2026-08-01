import { Colors } from '@/constants/theme';

export function useThemeColor(
  theme: "light" | "dark",
  colorName: keyof typeof Colors.light & keyof typeof Colors.dark
) {
  return Colors[theme][colorName]
}
