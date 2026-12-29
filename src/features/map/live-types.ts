export interface LiveMember {
  userId: string;
  name: string;
  avatarUrl: string | null;
  lat: number;
  lng: number;
  battery: number | null; // 0..1
  moving: boolean;
  updatedAt: string;
  updatedLabel: string; // "2 min ago"
  stale: boolean; // > 10 min old
  isMe: boolean;
}
