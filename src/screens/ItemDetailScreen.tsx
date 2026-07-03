import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Image,
  TouchableOpacity, Alert, ActivityIndicator, Modal, SafeAreaView,
} from 'react-native';
import { getItem, updateItem } from '../services/firestore';
import { generateModelFromImage } from '../services/tripo';
import { storage } from '../services/firebase';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import ModelViewer from '../components/ModelViewer';
import { Item } from '../types';

type GenerateStatus = 'idle' | 'uploading' | 'generating' | 'done' | 'error';

export default function ItemDetailScreen({ route, navigation }: any) {
  const { itemId } = route.params;
  const [item, setItem] = useState<Item | null>(null);
  const [loading, setLoading] = useState(true);
  const [show3D, setShow3D] = useState(false);
  const [fullscreen3D, setFullscreen3D] = useState(false);
  const [generateStatus, setGenerateStatus] = useState<GenerateStatus>('idle');
  const [modelProgress, setModelProgress] = useState(0);

  useEffect(() => {
    fetchItem();
  }, [itemId]);

  const fetchItem = async () => {
    try {
      const data = await getItem(itemId);
      setItem(data);
    } catch (e) {
      Alert.alert('Failed to load', String(e));
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate3D = async () => {
    if (!item?.photos?.[0]) {
      Alert.alert('Photo required', 'Please add a photo before generating a 3D model.');
      return;
    }
    setGenerateStatus('uploading');
    setModelProgress(0);
    try {
      const url = await generateModelFromImage(item.photos[0], (p) => {
        setGenerateStatus('generating');
        setModelProgress(p);
      });
      if (url) {
        // Upload GLB to Firebase Storage for permanent URL
        let permanentUrl = url;
        try {
          const glbRes = await fetch(url);
          const glbBlob = await glbRes.blob();
          const storageRef = ref(storage, `models/${itemId}.glb`);
          await uploadBytes(storageRef, glbBlob);
          permanentUrl = await getDownloadURL(storageRef);
        } catch (uploadErr) {
          console.warn('[3D] Storage upload failed, using Tripo URL:', uploadErr);
        }
        await updateItem(itemId, { modelUrl: permanentUrl });
        setItem(prev => prev ? { ...prev, modelUrl: permanentUrl } : prev);
        setGenerateStatus('done');
        setShow3D(true);
      } else {
        setGenerateStatus('error');
        Alert.alert('Generation failed', 'Please try again later.');
      }
    } catch (e) {
      setGenerateStatus('error');
      Alert.alert('Generation failed', String(e));
    }
  };

  const generateLabel = () => {
    switch (generateStatus) {
      case 'uploading': return 'Uploading photo...';
      case 'generating': return `Generating ${modelProgress}%`;
      case 'done': return 'Done!';
      default: return '生成 3D 模型';
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#1a1a2e" />
      </View>
    );
  }

  if (!item) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Item not found</Text>
      </View>
    );
  }

  const typeIcon = item.type === 'Ticket' ? '🎟️'
    : item.type === 'Magnet' ? '🧲'
    : item.type === 'Postcard' ? '📮'
    : item.type === 'Bottle' ? '🍶'
    : '📦';

  const isGenerating = generateStatus === 'uploading' || generateStatus === 'generating';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Photo */}
      {item.photos?.[0] ? (
        <Image
          source={{ uri: item.photos[0] }}
          style={styles.photo}
          onError={() => {}}
        />
      ) : (
        <View style={styles.photoPlaceholder}>
          <Text style={styles.photoIcon}>{typeIcon}</Text>
        </View>
      )}

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.name}>{item.name}</Text>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{typeIcon} {item.type}</Text>
        </View>
      </View>

      {/* Meta */}
      <View style={styles.metaRow}>
        {item.location ? (
          <View style={styles.metaItem}>
            <Text style={styles.metaIcon}>📍</Text>
            <Text style={styles.metaText}>{item.location}</Text>
          </View>
        ) : null}
        {item.date ? (
          <View style={styles.metaItem}>
            <Text style={styles.metaIcon}>📅</Text>
            <Text style={styles.metaText}>
              {new Date(item.date).toLocaleDateString('zh-TW')}
            </Text>
          </View>
        ) : null}
      </View>

      {/* Story */}
      {item.story ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Story</Text>
          <Text style={styles.story}>{item.story}</Text>
        </View>
      ) : null}

      {/* 3D Model Section */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>3D Model</Text>

        {item.modelUrl ? (
          <>
            <TouchableOpacity
              style={styles.toggleBtn}
              onPress={() => setShow3D(v => !v)}
            >
              <Text style={styles.toggleBtnText}>
                {show3D ? 'Hide 3D Preview' : 'Show 3D Preview'}
              </Text>
            </TouchableOpacity>
            {show3D && (
              <View style={styles.modelContainer}>
                <ModelViewer modelUrl={item.modelUrl} style={styles.modelViewer} />
                <TouchableOpacity style={styles.expandBtn} onPress={() => setFullscreen3D(true)}>
                  <Text style={styles.expandBtnText}>⛶</Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Re-generate option */}
            <TouchableOpacity
              style={[styles.generateBtn, styles.generateBtnSecondary, isGenerating && styles.generateBtnDisabled]}
              onPress={handleGenerate3D}
              disabled={isGenerating}
            >
              {isGenerating
                ? <ActivityIndicator size="small" color="#1a1a2e" />
                : <Text style={styles.generateBtnTextSecondary}>Regenerate 3D Model</Text>
              }
            </TouchableOpacity>
          </>
        ) : (
          <TouchableOpacity
            style={[styles.generateBtn, isGenerating && styles.generateBtnDisabled]}
            onPress={handleGenerate3D}
            disabled={isGenerating}
          >
            {isGenerating ? (
              <View style={styles.generateBtnInner}>
                <ActivityIndicator size="small" color="#fff" style={{ marginRight: 8 }} />
                <Text style={styles.generateBtnText}>{generateLabel() }</Text>
              </View>
            ) : (
              <Text style={styles.generateBtnText}>✨ Generate 3D Model</Text>
            )}
          </TouchableOpacity>
        )}

        {generateStatus === 'error' && (
          <Text style={styles.errorHint}>Generation failed. Please try with a clearer photo.</Text>
        )}
      </View>
      {/* Fullscreen 3D Modal */}
      {item.modelUrl && (
        <Modal visible={fullscreen3D} animationType="slide" onRequestClose={() => setFullscreen3D(false)}>
          <SafeAreaView style={styles.modalContainer}>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setFullscreen3D(false)}>
              <Text style={styles.closeBtnText}>✕</Text>
            </TouchableOpacity>
            <ModelViewer modelUrl={item.modelUrl} style={styles.fullscreenViewer} />
            <Text style={styles.hint}>Drag to rotate the model</Text>
          </SafeAreaView>
        </Modal>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#faf8f4' },
  content: { paddingBottom: 60 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  photo: { width: '100%', height: 280, resizeMode: 'cover' },
  photoPlaceholder: {
    width: '100%',
    height: 200,
    backgroundColor: '#f0ede8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoIcon: { fontSize: 64 },

  header: {
    paddingHorizontal: 24,
    paddingTop: 20,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  name: { flex: 1, fontSize: 24, fontWeight: '700', color: '#1a1a2e' },
  badge: {
    backgroundColor: '#f0ede8',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  badgeText: { fontSize: 13, color: '#555' },

  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaIcon: { fontSize: 14 },
  metaText: { fontSize: 14, color: '#666' },

  section: {
    paddingHorizontal: 24,
    paddingTop: 24,
  },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1a1a2e', marginBottom: 12 },
  story: { fontSize: 15, color: '#444', lineHeight: 24 },

  modelContainer: { position: 'relative', marginBottom: 12 },
  modelViewer: {},
  expandBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: 8,
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  expandBtnText: { color: '#fff', fontSize: 18 },
  modalContainer: { flex: 1, backgroundColor: '#1a1a2e' },
  closeBtn: {
    position: 'absolute',
    top: 56,
    right: 20,
    zIndex: 10,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 20,
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeBtnText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  fullscreenViewer: { flex: 1, height: undefined },
  hint: { color: 'rgba(255,255,255,0.5)', textAlign: 'center', fontSize: 13, paddingBottom: 20 },

  toggleBtn: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e6e1d8',
    marginBottom: 12,
  },
  toggleBtnText: { fontSize: 14, color: '#1a1a2e', fontWeight: '600' },

  generateBtn: {
    backgroundColor: '#1a1a2e',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
  },
  generateBtnSecondary: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#e6e1d8',
  },
  generateBtnDisabled: { opacity: 0.6 },
  generateBtnInner: { flexDirection: 'row', alignItems: 'center' },
  generateBtnText: { color: '#fff', fontSize: 15, fontWeight: '600' },
  generateBtnTextSecondary: { color: '#1a1a2e', fontSize: 14 },

  errorText: { fontSize: 16, color: '#999' },
  errorHint: { fontSize: 13, color: '#e07000', marginTop: 8, textAlign: 'center' },
});
