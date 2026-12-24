export interface User {
  id: number;
  name: string;
  email: string;
  avatar?: string;
  online?: boolean;
}

export interface UserSummary {
  id: number;
  username: string;
  displayName: string;
  profilePicture: string | null;
}