
export interface Message {
  id: string;
  content: string;
  sender: 'me' | 'other';
  createdAt: Date;
  status: 'sent' | 'delivered' | 'read';

  senderId?: number;
  senderName?: string;
  senderProfilePicture?: string | null;
  updatedAt?: Date;
  deleted?: boolean;
}

export interface Conversation {
  id: string;
  name: string;
  initials: string;
  online: boolean;
  lastMessage: string;
  updatedAt: Date;
  unreadCount: number;
  messages: Message[];

  type?: 'PRIVATE' | 'GROUP';
  memberIds?: number[];
  profilePicture?: string | null;
}

export interface ConversationResponse {
  id: number;
  name: string;
  type: 'PRIVATE' | 'GROUP';
  createdById: number;
  memberIds: number[];
  profilePicture: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface IncomingChatMessage {
  id: number;
  content: string;
  senderId: number;
  senderName: string;
  senderProfilePicture: string | null;
  conversationId: number;
  createdAt: string;
  updatedAt: string;
  deleted: boolean;
}


export interface MessageResponse {
  id: number;
  content: string;
  senderId: number;
  senderName: string;
  senderProfilePicture: string | null;
  conversationId: number;
  createdAt: string;
  updatedAt: string;
  deleted: boolean;
}

export interface MessagePageResponse {
  content: MessageResponse[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}
