import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

type Props = { inverse?: boolean; compact?: boolean };

export function OfficialProductBrand({ inverse = false, compact = false }: Props) {
  return (
    <View style={[styles.wrap, compact && styles.compact]} accessibilityLabel="An official product of Integrated Solutions">
      <Text style={[styles.label, inverse && styles.inverse]}>AN OFFICIAL PRODUCT OF</Text>
      <Image
        source={require('@/assets/images/integrated-solutions-logo.svg')}
        contentFit="contain"
        style={[styles.logo, compact && styles.compactLogo]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 4 },
  compact: { alignItems: 'flex-start', gap: 2 },
  label: { color: '#52615B', fontSize: 9, fontWeight: '800', letterSpacing: 1.6 },
  inverse: { color: 'rgba(255,255,255,.72)' },
  logo: { width: 190, height: 74 },
  compactLogo: { width: 126, height: 47 },
});
