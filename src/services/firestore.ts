import {
  collection, addDoc, getDocs, getDoc,
  doc, deleteDoc, updateDoc, query,
  where, orderBy, serverTimestamp,
} from 'firebase/firestore';
import { db } from './firebase';
import { Item, Moodboard } from '../types';

// --- Items ---

export const addItem = async (userId: string, data: Omit<Item, 'id' | 'createdAt'>) => {
  const ref = await addDoc(collection(db, 'items'), {
    ...data,
    userId,
    createdAt: serverTimestamp(),
  });
  return ref.id;
};

export const getItems = async (userId: string): Promise<Item[]> => {
  const q = query(
    collection(db, 'items'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Item));
};

export const getItem = async (itemId: string): Promise<Item | null> => {
  const snapshot = await getDoc(doc(db, 'items', itemId));
  if (!snapshot.exists()) return null;
  return { id: snapshot.id, ...snapshot.data() } as Item;
};

export const deleteItem = async (itemId: string) => {
  await deleteDoc(doc(db, 'items', itemId));
};

export const updateItem = async (itemId: string, data: Partial<Item>) => {
  await updateDoc(doc(db, 'items', itemId), data);
};

// --- Moodboards ---

export const getMoodboards = async (userId: string): Promise<Moodboard[]> => {
  const q = query(
    collection(db, 'moodboards'),
    where('userId', '==', userId),
    orderBy('createdAt', 'desc')
  );
  const snapshot = await getDocs(q);
  return snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Moodboard));
};
