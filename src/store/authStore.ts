import { create } from 'zustand';
import { User } from '@/domain';

interface AuthState {
  user: User | null;
  lastBucketId: string | null;
  setUser: (user: User | null) => void;
  setLastBucketId: (bucketId: string | null) => void;
  logout: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  lastBucketId: null,
  setUser: (user) => set({ user }),
  setLastBucketId: (lastBucketId) => set({ lastBucketId }),
  logout: () => set({ user: null, lastBucketId: null }),
}));
