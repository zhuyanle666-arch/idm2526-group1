import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, Image, Alert, ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useAuth } from '../hooks/useAuth';
import { addItem } from '../services/firestore';
import { generateModelFromImage } from '../services/tripo';
import { Item } from '../types';

const ITEM_TYPES: Item['type'][] = ['Ticket', 'Magnet', 'Postcard', 'Bottle', 'Other'];
const TYPE_LABELS: Record<Item['type'], string> = {
  Ticket: '🎟️ Ticket',
  Magnet: '🧲 Magnet',
  Postcard: '📮 Postcard',
  Bottle: '🍶 Bottle',
  Other: '📦 Other',
};

type GenerateStatus = 'idle' | 'uploading' | 'generating' | 'done' | 'error';

export default function AddItemScreen({ navigation }: any) {
  const { user } = useAuth();
  const [name, setName] = useState('');
  const [type, setType] = useState<Item['type']>('Other');
  const [location, setLocation] = useState('');
  const [story, setStory] = useState('');
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [generateStatus, setGenerateStatus] = useState<GenerateStatus>('idle');
  const [modelProgress, setModelProgress] = useState(0);
  const [modelUrl, setModelUrl] = useState<string | null>(null);

  const pickPhoto = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Please allow photo library access in Settings.');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      const uri = result.assets[0].uri;
      setPhotoUri(uri);
      startModelGeneration(uri);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Required', 'Please allow camera access in Settings.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ quality: 0.8 });
    if (!result.canceled && result.assets[0]) {
      const uri = result.assets[0].uri;
      setPhotoUri(uri);
      startModelGeneration(uri);
    }
  };

  const startModelGeneration = async (uri: string) => {
    setGenerateStatus('uploading');
    setModelProgress(0);
    setModelUrl(null);
    try {
      const url = await generateModelFromImage(uri, (progress) => {
        setGenerateStatus('generating');
        setModelProgress(progress);
      });
      if (url) {
        setModelUrl(url);
        setGenerateStatus('done');
      } else {
        setGenerateStatus('error');
      }
    } catch (e) {
      console.error(e);
      setGenerateStatus('error');
    }
  };

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert('Name required', 'Please enter a name for this item.');
      return;
    }
    if (!user) return;
    setSaving(true);
    try {
      await addItem(user.uid, {
        name: name.trim(),
        type,
        location: location.trim(),
        date: new Date(),
        story: story.trim(),
        emotionTags: [],
        photos: photoUri ? [photoUri] : [],
        modelUrl: modelUrl ?? undefined,
        userId: user.uid,
      });
      navigation.goBack();
    } catch (e) {
      Alert.alert('Save failed', String(e));
    } finally {
      setSaving(false);
    }
  };

  const generateStatusLabel = () => {
    switch (generateStatus) {
      case 'uploading': return 'Uploading photo...';
      case 'generating': return `Generating 3D model ${modelProgress}%`;
      case 'done': return '✅ 3D model ready';
      case 'error': return '⚠️ 3D generation failed (you can still save)';
      default: return '';
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Add Item</Text>

      {/* Photo */}
      <Text style={styles.label}>Photo</Text>
      <View style={styles.photoRow}>
        <TouchableOpacity style={styles.photoBtn} onPress={pickPhoto}>
          <Text style={styles.photoBtnText}>📁 Library</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.photoBtn} onPress={takePhoto}>
          <Text style={styles.photoBtnText}>📷 Camera</Text>
        </TouchableOpacity>
      </View>
      {photoUri && (
        <Image source={{ uri: photoUri }} style={styles.preview} />
      )}

      {/* 3D Generation Status */}
      {generateStatus !== 'idle' && (
        <View style={[
          styles.statusBanner,
          generateStatus === 'done' && styles.statusBannerSuccess,
          generateStatus === 'error' && styles.statusBannerError,
        ]}>
          {(generateStatus === 'uploading' || generateStatus === 'generating') && (
            <ActivityIndicator size="small" color="#1a1a2e" style={{ marginRight: 8 }} />
          )}
          <Text style={styles.statusText}>{generateStatusLabel()}</Text>
        </View>
      )}

      {/* Name */}
      <Text style={styles.label}>Name *</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder="e.g. Tokyo Tower ticket"
        placeholderTextColor="#aaa"
      />

      {/* Type */}
      <Text style={styles.label}>Type</Text>
      <View style={styles.typeRow}>
        {ITEM_TYPES.map(t => (
          <TouchableOpacity
            key={t}
            style={[styles.typeChip, type === t && styles.typeChipActive]}
            onPress={() => setType(t)}
          >
            <Text style={[styles.typeChipText, type === t && styles.typeChipTextActive]}>
              {TYPE_LABELS[t]}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Location */}
      <Text style={styles.label}>Location</Text>
      <TextInput
        style={styles.input}
        value={location}
        onChangeText={setLocation}
        placeholder="e.g. Tokyo, Japan"
        placeholderTextColor="#aaa"
      />

      {/* Story */}
      <Text style={styles.label}>Story</Text>
      <TextInput
        style={[styles.input, styles.textarea]}
        value={story}
        onChangeText={setStory}
        placeholder="Write the story behind this item..."
        placeholderTextColor="#aaa"
        multiline
        numberOfLines={4}
      />

      {/* Save */}
      <TouchableOpacity
        style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
        onPress={handleSave}
        disabled={saving}
      >
        {saving
          ? <ActivityIndicator color="#fff" />
          : <Text style={styles.saveBtnText}>Save</Text>
        }
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f4' },
  content: { padding: 24, paddingBottom: 60 },
  title: { fontSize: 24, fontWeight: '700', color: '#1a1a2e', marginBottom: 24, marginTop: 8 },

  label: { fontSize: 14, fontWeight: '600', color: '#1a1a2e', marginBottom: 8, marginTop: 16 },

  photoRow: { flexDirection: 'row', gap: 12 },
  photoBtn: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e6e1d8',
    borderStyle: 'dashed',
  },
  photoBtnText: { fontSize: 14, color: '#555' },
  preview: {
    width: '100%',
    height: 200,
    borderRadius: 12,
    marginTop: 12,
    resizeMode: 'cover',
  },

  statusBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f0f0f8',
    borderRadius: 10,
    padding: 12,
    marginTop: 12,
  },
  statusBannerSuccess: { backgroundColor: '#e8f5e9' },
  statusBannerError: { backgroundColor: '#fff3e0' },
  statusText: { fontSize: 13, color: '#333', flex: 1 },

  input: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    fontSize: 15,
    color: '#1a1a2e',
    borderWidth: 1,
    borderColor: '#e6e1d8',
  },
  textarea: { height: 100, textAlignVertical: 'top' },

  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  typeChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e6e1d8',
    backgroundColor: '#fff',
  },
  typeChipActive: { backgroundColor: '#1a1a2e', borderColor: '#1a1a2e' },
  typeChipText: { fontSize: 13, color: '#555' },
  typeChipTextActive: { color: '#fff' },

  saveBtn: {
    backgroundColor: '#1a1a2e',
    borderRadius: 14,
    padding: 18,
    alignItems: 'center',
    marginTop: 32,
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: { color: '#fff', fontSize: 16, fontWeight: '600' },
});
