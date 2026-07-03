import React, { useRef, useEffect, useCallback } from 'react';
import { View, StyleSheet, ActivityIndicator, Text, PanResponder } from 'react-native';
import { GLView, ExpoWebGLRenderingContext } from 'expo-gl';
import { Renderer } from 'expo-three';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { cacheDirectory, downloadAsync, readAsStringAsync, EncodingType } from 'expo-file-system/legacy';

interface Props {
  modelUrl: string;
  style?: object;
}

// Strip embedded textures from a GLB buffer so GLTFLoader doesn't
// try to create Blob URLs (unsupported in React Native / Hermes).
function stripGLBTextures(buffer: ArrayBuffer): ArrayBuffer {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) return buffer; // not a GLB

  const jsonLength = view.getUint32(12, true);
  const jsonBytes = new Uint8Array(buffer, 20, jsonLength);

  let jsonStr = '';
  for (let i = 0; i < jsonLength; i++) jsonStr += String.fromCharCode(jsonBytes[i]);

  const gltf = JSON.parse(jsonStr);
  delete gltf.textures;
  delete gltf.images;
  delete gltf.samplers;
  if (gltf.materials) {
    gltf.materials = gltf.materials.map((m: any) => {
      const mat = { ...m };
      const pbr = mat.pbrMetallicRoughness ? { ...mat.pbrMetallicRoughness } : {};
      delete pbr.baseColorTexture;
      delete pbr.metallicRoughnessTexture;
      mat.pbrMetallicRoughness = pbr;
      delete mat.normalTexture;
      delete mat.occlusionTexture;
      delete mat.emissiveTexture;
      delete mat.extensions;
      delete mat.extras;
      return mat;
    });
  }
  delete gltf.extensions;
  delete gltf.extensionsUsed;
  delete gltf.extensionsRequired;

  const newJsonStr = JSON.stringify(gltf);
  const newJsonBytes: number[] = [];
  for (let i = 0; i < newJsonStr.length; i++) newJsonBytes.push(newJsonStr.charCodeAt(i));
  while (newJsonBytes.length % 4 !== 0) newJsonBytes.push(0x20); // pad with spaces

  const newJsonLen = newJsonBytes.length;
  const binOffset = 20 + jsonLength;
  const hasBin = binOffset + 8 <= buffer.byteLength;
  const binSize = hasBin ? 8 + view.getUint32(binOffset, true) : 0;
  const newTotal = 12 + 8 + newJsonLen + binSize;

  const result = new ArrayBuffer(newTotal);
  const rv = new DataView(result);
  const rb = new Uint8Array(result);

  rv.setUint32(0, 0x46546c67, true);
  rv.setUint32(4, 2, true);
  rv.setUint32(8, newTotal, true);
  rv.setUint32(12, newJsonLen, true);
  rv.setUint32(16, 0x4e4f534a, true); // JSON chunk type
  for (let i = 0; i < newJsonLen; i++) rb[20 + i] = newJsonBytes[i];
  if (hasBin) rb.set(new Uint8Array(buffer, binOffset, binSize), 20 + newJsonLen);

  return result;
}

export default function ModelViewer({ modelUrl, style }: Props) {
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const animFrameRef = useRef<number>(0);
  const mountedRef = useRef(true);
  const rotationRef = useRef({ y: Math.PI, x: 0 });
  const modelRef = useRef<THREE.Object3D | null>(null);
  const lastGestureRef = useRef({ dx: 0, dy: 0 });
  const isDraggingRef = useRef(false);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        lastGestureRef.current = { dx: 0, dy: 0 };
        isDraggingRef.current = true;
      },
      onPanResponderMove: (_, gs) => {
        const deltaDx = gs.dx - lastGestureRef.current.dx;
        const deltaDy = gs.dy - lastGestureRef.current.dy;
        lastGestureRef.current = { dx: gs.dx, dy: gs.dy };
        rotationRef.current.y += deltaDx * 0.01;
        rotationRef.current.x += deltaDy * 0.008;
        rotationRef.current.x = Math.max(-0.8, Math.min(0.8, rotationRef.current.x));
      },
      onPanResponderRelease: () => { isDraggingRef.current = false; },
      onPanResponderTerminate: () => { isDraggingRef.current = false; },
    }),
  ).current;

  const onContextCreate = useCallback(async (gl: ExpoWebGLRenderingContext) => {
    const renderer = new Renderer({ gl });
    renderer.setSize(gl.drawingBufferWidth, gl.drawingBufferHeight);
    renderer.setClearColor(0x1a1a2e);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      60,
      gl.drawingBufferWidth / gl.drawingBufferHeight,
      0.01,
      1000,
    );
    camera.position.set(0, 0, 3);
    camera.lookAt(0, 0, 0);

    scene.add(new THREE.AmbientLight(0xffffff, 3.0));
    const dir1 = new THREE.DirectionalLight(0xffffff, 2.0);
    dir1.position.set(5, 10, 5);
    scene.add(dir1);
    const dir2 = new THREE.DirectionalLight(0x8888ff, 1.5);
    dir2.position.set(-5, -5, -3);
    scene.add(dir2);

    try {
      const cacheUri = `${cacheDirectory}model_${Date.now()}.glb`;
      console.log('[ModelViewer] url:', modelUrl.substring(0, 80));
      console.log('[ModelViewer] downloading...');
      await downloadAsync(modelUrl, cacheUri);
      console.log('[ModelViewer] download done, reading...');
      const base64 = await readAsStringAsync(cacheUri, { encoding: EncodingType.Base64 });
      console.log('[ModelViewer] read done, parsing...');

      const binaryStr = atob(base64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

      const stripped = stripGLBTextures(bytes.buffer);

      const loader = new GLTFLoader();
      loader.parse(
        stripped,
        '',
        (gltf) => {
          const model = gltf.scene;
          // expo-gl workaround: a MeshBasicMaterial object must exist in scene to render correctly
          // expo-gl workaround: needs a rendered MeshBasicMaterial in frustum
          const dummy = new THREE.Mesh(
            new THREE.BoxGeometry(0.01, 0.01, 0.01),
            new THREE.MeshBasicMaterial({ color: 0x1a1a2e }),
          );
          dummy.position.set(0, -1.6, 0);
          scene.add(dummy);

          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3()).length();
          const center = box.getCenter(new THREE.Vector3());
          model.position.sub(center);
          model.scale.setScalar(size > 0 ? 2 / size : 1);
          model.rotation.y = Math.PI;
          modelRef.current = model;
          scene.add(model);
          setLoading(false);

          let frameCount = 0;
          const animate = () => {
            if (!mountedRef.current) return;
            animFrameRef.current = requestAnimationFrame(animate);
            if (frameCount++ < 3) console.log('[animate] frame', frameCount, 'rotY:', rotationRef.current.y.toFixed(2));
            if (!isDraggingRef.current) rotationRef.current.y += 0.005;
            model.rotation.y = rotationRef.current.y;
            model.rotation.x = rotationRef.current.x;
            try {
              renderer.render(scene, camera);
              gl.endFrameEXP();
            } catch (renderErr) {
              // skip frame on transient render error
            }
          };
          animate();
        },
        (err) => {
          console.error('[ModelViewer] parse error:', err);
          setError('Failed to parse 3D model');
          setLoading(false);
        },
      );
    } catch (e) {
      console.error('[ModelViewer] error:', e);
      setError('Failed to download model');
      setLoading(false);
    }
  }, [modelUrl]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  return (
    <View style={[styles.container, style]}>
      <GLView style={StyleSheet.absoluteFill} onContextCreate={onContextCreate} />
      <View style={StyleSheet.absoluteFill} {...panResponder.panHandlers} />
      {loading && !error && (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color="#fff" />
          <Text style={styles.overlayText}>Loading 3D model...</Text>
        </View>
      )}
      {error && (
        <View style={styles.overlay}>
          <Text style={styles.errorText}>{error}</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 280,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#1a1a2e',
    flexShrink: 0,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  overlayText: { color: '#fff', fontSize: 14 },
  errorText: { color: '#ff6b6b', fontSize: 14 },
});
