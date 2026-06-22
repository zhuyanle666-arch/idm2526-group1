export interface User {
  uid: string;
  email: string;
  displayName?: string;
  createdAt: Date;
}

export interface Item {
  id: string;
  userId: string;
  name: string;
  type: 'Ticket' | 'Magnet' | 'Postcard' | 'Bottle' | 'Other';
  location: string;
  date: Date;
  story: string;
  emotionTags: string[];
  photos: string[];
  modelUrl?: string;
  createdAt: Date;
}

export interface MoodboardElement {
  id: string;
  type: 'item' | 'text' | 'photo';
  x: number;
  y: number;
  width: number;
  height: number;
  itemId?: string;
  content?: string;
  photoUrl?: string;
}

export interface Moodboard {
  id: string;
  userId: string;
  title: string;
  backgroundColor: string;
  elements: MoodboardElement[];
  shareUrl?: string;
  isPublished: boolean;
  createdAt: Date;
  updatedAt: Date;
}
