import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

export type MapMarkerKind = 'charger' | 'place' | 'start' | 'destination' | 'stop' | 'user';

const markerStyle: Record<MapMarkerKind, { color: string; icon: keyof typeof Ionicons.glyphMap }> = {
  charger: { color: '#116B4F', icon: 'flash' },
  place: { color: '#7A3E9D', icon: 'sparkles' },
  start: { color: '#256D3E', icon: 'flag' },
  destination: { color: '#C54436', icon: 'location' },
  stop: { color: '#D47716', icon: 'ellipse' },
  user: { color: '#2563A8', icon: 'navigate' },
};

export function MapMarkerVisual({ kind, selected = false, small = false }: { kind: MapMarkerKind; selected?: boolean; small?: boolean }) {
  const config = markerStyle[kind];
  return (
    <View style={[styles.wrap, small && styles.smallWrap]}>
      <View style={[styles.pin, small && styles.smallPin, { backgroundColor: config.color }, selected && styles.selected]}>
        <Ionicons name={selected ? 'checkmark' : config.icon} size={small ? 11 : 17} color="white" />
      </View>
      {!small && <View style={[styles.tip, { borderTopColor: config.color }]} />}
    </View>
  );
}

export function MapLegend({ items = ['charger', 'place', 'start', 'destination'] }: { items?: MapMarkerKind[] }) {
  const labels: Record<MapMarkerKind, string> = {
    charger: 'EV charger', place: 'Nearby place', start: 'Start', destination: 'Destination', stop: 'Route stop', user: 'You',
  };
  return (
    <View style={styles.legend}>
      {items.map(kind => (
        <View key={kind} style={styles.legendItem}>
          <MapMarkerVisual kind={kind} small />
          <Text style={styles.legendText}>{labels[kind]}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: 38, height: 48, alignItems: 'center' },
  smallWrap: { width: 22, height: 22, justifyContent: 'center' },
  pin: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: 'white', elevation: 7, shadowColor: '#000', shadowOpacity: .22, shadowRadius: 4, shadowOffset: { width: 0, height: 3 } },
  smallPin: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, elevation: 0 },
  selected: { borderColor: '#C8FF52', transform: [{ scale: 1.1 }] },
  tip: { width: 0, height: 0, borderLeftWidth: 7, borderRightWidth: 7, borderTopWidth: 10, borderLeftColor: 'transparent', borderRightColor: 'transparent', marginTop: -3 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, backgroundColor: 'rgba(255,255,255,.96)', borderRadius: 18, paddingHorizontal: 12, paddingVertical: 9, elevation: 5 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  legendText: { color: '#24342C', fontSize: 11, fontWeight: '700' },
});
