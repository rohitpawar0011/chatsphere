
export type MessageStatus = 'sent' | 'delivered' | 'read';

export type MessageEventType =
  | 'MESSAGE_CREATED'
  | 'MESSAGE_UPDATED'
  | 'MESSAGE_DELETED'
  | 'MESSAGE_DELIVERED'
  | 'MESSAGE_READ';

export interface MessageAttachment {
  id: number;
  originalFileName: string;
  contentType: string;
  fileSize: number;
  url: string;
  createdAt: string;
}

export interface Message {
  id: string;
  content: string;
  sender: 'me' | 'other';
  createdAt: Date;
  status: MessageStatus;

  senderId?: number;
  senderName?: string;
  senderProfilePicture?: string | null;
  updatedAt?: Date;
  edited?: boolean;
  deleted?: boolean;
  attachments?: MessageAttachment[];
}

export interface PresenceState {
  online: boolean;
  lastSeenAt: string | null;
}

export interface PresenceEvent {
  userId: number;
  online: boolean;
  lastSeenAt: string | null;
}

export interface TypingEvent {
  conversationId: number;
  userId: number;
  displayName?: string;
  isTyping: boolean;
}

export interface TypingUser {
  userId: number;
  displayName: string;
}

export interface Conversation {
  id: string;
  name: string;
  initials: string;
  online: boolean;
  lastSeenAt?: Date | string | null;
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
  online?: boolean;
  lastSeenAt?: string | null;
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
  edited?: boolean;
  deleted: boolean;
  status?: MessageStatus;
  attachments?: MessageAttachment[];
}

export interface MessageReceiptEvent {
  messageId: number;
  conversationId: number;
  recipientId: number;
  status: MessageStatus;
  deliveredAt: string | null;
  readAt: string | null;
}

export interface MessageSocketEvent {
  type: MessageEventType;
  message?: IncomingChatMessage | null;
  receipt?: MessageReceiptEvent | null;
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
  edited?: boolean;
  deleted: boolean;
  status?: MessageStatus;
  attachments?: MessageAttachment[];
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
