import { Ionicons } from '@expo/vector-icons';
import { Colors } from '@/constants/theme';
import { db } from '@/firebase/firebaseConfig';
import { rankRecommendations } from '@/services/recommendationEngine';
import { useRouter } from 'expo-router';
import { collection, getDocs } from 'firebase/firestore';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useColorScheme,
} from 'react-native';

type Business = {
  id: string;
  name: string;
  address: string;
  city: string;
  category: string;
  ownershipStatus: string;
};

const ALL = 'All';

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function mapBusiness(id: string, data: Record<string, unknown>): Business {
  return {
    id,
    name: text(data.name) || 'Unnamed business',
    address: text(data.address),
    city: text(data.city),
    category: text(data.category) || 'Uncategorized',
    ownershipStatus: text(data.ownership_status) || 'Not specified',
  };
}

export default function Discover() {
  const theme = Colors[useColorScheme() ?? 'light'];
  const router = useRouter();
  const [city, setCity] = useState('Atlanta');
  const [businesses, setBusinesses] = useState<Business[]>([]);
  const [category, setCategory] = useState(ALL);
  const [ownership, setOwnership] = useState(ALL);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [smart, setSmart] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const snapshot = await getDocs(collection(db, 'businesses'));
      setBusinesses(
        snapshot.docs
          .map((document) => mapBusiness(document.id, document.data()))
          .sort((a, b) => a.name.localeCompare(b.name)),
      );
    } catch (loadError) {
      console.error('Failed to load businesses:', loadError);
      setError('Businesses could not be loaded. Check your connection and Firestore rules.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const categories = useMemo(
    () => [ALL, ...new Set(businesses.map((business) => business.category))].sort((a, b) =>
      a === ALL ? -1 : b === ALL ? 1 : a.localeCompare(b),
    ),
    [businesses],
  );
  const ownershipStatuses = useMemo(
    () => [ALL, ...new Set(businesses.map((business) => business.ownershipStatus))].sort((a, b) =>
      a === ALL ? -1 : b === ALL ? 1 : a.localeCompare(b),
    ),
    [businesses],
  );

  const filtered = useMemo(() => {
    const cityFilter = city.trim().toLowerCase();
    return businesses.filter(
      (business) =>
        (!cityFilter || business.city.toLowerCase().includes(cityFilter)) &&
        (category === ALL || business.category === category) &&
        (ownership === ALL || business.ownershipStatus === ownership),
    );
  }, [businesses, category, city, ownership]);

  const ranked = useMemo(
    () =>
      rankRecommendations(
        filtered.map((business) => {
          const searchable = `${business.category} ${business.ownershipStatus}`.toLowerCase();
          return {
            id: business.id,
            name: business.name,
            categories: business.category.split(/[,/&]/).map((value) => value.trim()),
            blackOwned: /black.?owned|black.?founded|black institution/.test(searchable),
            communityVerified: /verified|historic/.test(business.ownershipStatus.toLowerCase()),
            touristRelevance: /park|museum|recreation|tour|landmark|attraction/.test(searchable) ? 1 : 0,
          };
        }),
        {
          categories: ['restaurant', 'food', 'park', 'museum', 'recreation', 'landmark'],
          prioritizeBlackOwned: true,
          preferVerified: true,
        },
      ),
    [filtered],
  );

  const shown = useMemo(() => {
    if (!smart) return filtered;
    const order = new Map(ranked.map((item, index) => [item.id, index]));
    return [...filtered].sort((a, b) => (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999));
  }, [filtered, ranked, smart]);

  const scoreById = useMemo(() => new Map(ranked.map((item) => [item.id, item])), [ranked]);

  const renderFilter = (label: string, values: string[], selected: string, select: (value: string) => void) => (
    <View style={styles.filterGroup}>
      <Text style={[styles.filterLabel, { color: theme.onSurfaceVariant }]}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {values.map((value) => {
          const active = selected === value;
          return (
            <TouchableOpacity
              key={value}
              onPress={() => select(value)}
              style={[
                styles.chip,
                { backgroundColor: active ? theme.primary : theme.surfaceContainerHigh },
              ]}
            >
              <Text style={{ color: active ? theme.onPrimary : theme.onSurface, fontWeight: '700' }}>{value}</Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: theme.background }]}>
      <Text style={[styles.kicker, { color: theme.primary }]}>COMMUNITY GREENBOOK</Text>
      <Text style={[styles.title, { color: theme.onBackground }]}>Good places near your charge</Text>
      <Text style={{ color: theme.onSurfaceVariant, lineHeight: 20 }}>
        Black-owned businesses, landmarks, and community institutions.
      </Text>

      <View style={styles.search}>
        <TextInput
          value={city}
          onChangeText={setCity}
          style={[styles.input, { backgroundColor: theme.surfaceContainerHigh, color: theme.onSurface }]}
          placeholder="Filter by city"
          placeholderTextColor={theme.onSurfaceVariant}
        />
        <TouchableOpacity style={[styles.go, { backgroundColor: theme.primary }]} onPress={() => void load()}>
          <Ionicons name="refresh" color={theme.onPrimary} size={20} />
        </TouchableOpacity>
      </View>

      {renderFilter('CATEGORY', categories, category, setCategory)}
      {renderFilter('OWNERSHIP', ownershipStatuses, ownership, setOwnership)}

      <TouchableOpacity
        style={[styles.smart, { backgroundColor: theme.tertiaryContainer }]}
        onPress={() => setSmart((value) => !value)}
        disabled={!filtered.length}
      >
        <Ionicons name="options" size={19} color={theme.onTertiaryContainer} />
        <Text style={{ color: theme.onTertiaryContainer, fontWeight: '900' }}>
          {smart ? 'Showing smart-ranked businesses' : 'Smart-rank these businesses'}
        </Text>
      </TouchableOpacity>

      {loading ? (
        <ActivityIndicator style={styles.loading} color={theme.primary} />
      ) : (
        <FlatList
          data={shown}
          keyExtractor={(business) => business.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={
            error ? <Text style={[styles.message, { color: theme.error }]}>{error}</Text> : null
          }
          ListEmptyComponent={
            <Text style={[styles.message, { color: theme.onSurfaceVariant }]}>
              No businesses match these filters.
            </Text>
          }
          renderItem={({ item }) => {
            const result = scoreById.get(item.id);
            const location = [item.address, item.city].filter(Boolean).join(' · ') || 'Location not provided';
            return (
              <View style={[styles.card, { backgroundColor: theme.surfaceContainerLow }]}>
                <View style={styles.cardTop}>
                  <Text style={[styles.cardTitle, { color: theme.onSurface }]}>{item.name}</Text>
                  {smart && <Text style={[styles.score, { color: theme.primary }]}>{result?.score ?? 0}</Text>}
                </View>
                <Text style={{ color: theme.onSurfaceVariant }}>{location}</Text>
                <Text style={[styles.category, { color: theme.tertiary }]}>{item.category}</Text>
                <Text style={[styles.ownership, { color: theme.onSurfaceVariant }]}>{item.ownershipStatus}</Text>
                {smart && result?.reasons.length ? (
                  <Text style={[styles.reasons, { color: theme.onSurfaceVariant }]}>
                    {result.reasons.join(' • ')} · {result.confidence}% data confidence
                  </Text>
                ) : null}
              </View>
            );
          }}
        />
      )}

      <TouchableOpacity style={[styles.fab, { backgroundColor: theme.primary }]} onPress={() => router.push('/recommend')}>
        <Ionicons name="add" size={22} color={theme.onPrimary} />
        <Text style={{ color: theme.onPrimary, fontWeight: '900' }}>Suggest</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: 58, paddingHorizontal: 20 },
  kicker: { fontSize: 11, fontWeight: '900', letterSpacing: 1.5 },
  title: { fontSize: 30, lineHeight: 34, fontWeight: '900', marginVertical: 7 },
  search: { flexDirection: 'row', gap: 10, marginTop: 18 },
  input: { flex: 1, minHeight: 50, borderRadius: 16, paddingHorizontal: 16 },
  go: { width: 50, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  filterGroup: { marginTop: 12 },
  filterLabel: { fontSize: 10, fontWeight: '900', letterSpacing: 1.2, marginBottom: 6 },
  chips: { gap: 8, paddingRight: 20 },
  chip: { borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
  smart: {
    minHeight: 48,
    borderRadius: 16,
    marginTop: 12,
    flexDirection: 'row',
    gap: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loading: { marginTop: 30 },
  list: { paddingVertical: 18, paddingBottom: 100, gap: 12 },
  message: { paddingVertical: 20, textAlign: 'center' },
  card: { padding: 17, borderRadius: 20 },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  cardTitle: { fontSize: 18, fontWeight: '900', marginBottom: 5, flex: 1 },
  score: { fontSize: 18, fontWeight: '900' },
  category: { fontWeight: '800', marginTop: 8 },
  ownership: { fontSize: 12, marginTop: 4 },
  reasons: { fontSize: 12, marginTop: 8 },
  fab: {
    position: 'absolute',
    right: 20,
    bottom: 20,
    height: 52,
    borderRadius: 26,
    paddingHorizontal: 18,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    elevation: 8,
  },
});
