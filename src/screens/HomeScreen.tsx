import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView,
  TouchableOpacity, FlatList, ActivityIndicator,
} from 'react-native';
import { useAuth } from '../hooks/useAuth';
import { subscribeItems } from '../services/firestore';
import { logoutUser } from '../services/auth';
import { Item } from '../types';

export default function HomeScreen({ navigation }: any) {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeItems(
      user.uid,
      (data) => { setItems(data); setLoading(false); },
      (err) => { console.error('[HomeScreen]', err.message); setLoading(false); },
    );
    return unsub;
  }, [user]);

  const recentItems = items.slice(0, 4);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>

      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Welcome back 👋</Text>
          <Text style={styles.name}>{user?.displayName || 'Traveller'}</Text>
        </View>
        <TouchableOpacity onPress={logoutUser} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>Sign out</Text>
        </TouchableOpacity>
      </View>

      {/* Stats */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{items.length}</Text>
          <Text style={styles.statLabel}>Items</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>
            {[...new Set(items.map(i => i.location).filter(Boolean))].length}
          </Text>
          <Text style={styles.statLabel}>Destinations</Text>
        </View>
      </View>

      {/* Add Button */}
      <TouchableOpacity
        style={styles.addButton}
        onPress={() => navigation.navigate('AddItem')}
      >
        <Text style={styles.addButtonText}>＋ Add Item</Text>
      </TouchableOpacity>

      {/* Recent Items */}
      <Text style={styles.sectionTitle}>Recent Items</Text>

      {loading ? (
        <ActivityIndicator style={{ marginTop: 24 }} />
      ) : recentItems.length === 0 ? (
        <View style={styles.emptyState}>
          <Text style={styles.emptyIcon}>🧳</Text>
          <Text style={styles.emptyTitle}>No items yet</Text>
          <Text style={styles.emptySubtitle}>Start building your personal travel museum by adding your first souvenir.</Text>
        </View>
      ) : (
        <FlatList
          data={recentItems}
          keyExtractor={item => item.id}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12 }}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={styles.itemCard}
              onPress={() => navigation.navigate('ItemDetail', { itemId: item.id })}
            >
              <View style={styles.itemCardThumb}>
                <Text style={styles.itemCardIcon}>
                  {item.type === 'Ticket' ? '🎟️'
                    : item.type === 'Magnet' ? '🧲'
                    : item.type === 'Postcard' ? '📮'
                    : item.type === 'Bottle' ? '🍶'
                    : '📦'}
                </Text>
              </View>
              <Text style={styles.itemCardName} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.itemCardLocation} numberOfLines={1}>{item.location}</Text>
            </TouchableOpacity>
          )}
        />
      )}

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f4' },
  content: { padding: 24, paddingBottom: 48 },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
    marginTop: 16,
  },
  greeting: { fontSize: 14, color: '#8a8a9a', marginBottom: 2 },
  name: { fontSize: 24, fontWeight: '700', color: '#1a1a2e' },
  logoutBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e6e1d8',
  },
  logoutText: { fontSize: 13, color: '#8a8a9a' },

  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#e6e1d8',
    alignItems: 'center',
  },
  statNumber: { fontSize: 28, fontWeight: '700', color: '#1a1a2e' },
  statLabel: { fontSize: 12, color: '#8a8a9a', marginTop: 4 },

  addButton: {
    backgroundColor: '#1a1a2e',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginBottom: 32,
  },
  addButtonText: { color: '#fff', fontSize: 16, fontWeight: '600' },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1a1a2e',
    marginBottom: 16,
  },

  emptyState: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 16, fontWeight: '600', color: '#1a1a2e', marginBottom: 8 },
  emptySubtitle: { fontSize: 14, color: '#8a8a9a', textAlign: 'center', lineHeight: 20 },

  itemCard: {
    width: 140,
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#e6e1d8',
  },
  itemCardThumb: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#f5f3ef',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  itemCardIcon: { fontSize: 36 },
  itemCardName: { fontSize: 13, fontWeight: '600', color: '#1a1a2e', marginBottom: 2 },
  itemCardLocation: { fontSize: 12, color: '#8a8a9a' },
});
