export interface ProfileResponse {
  id: number;
  username: string;
  displayName: string;
  email: string;
  profilePicture: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProfileUpdateRequest {
  displayName?: string;
  username?: string;
}
