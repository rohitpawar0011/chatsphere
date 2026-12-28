
import { Injectable, inject } from '@angular/core';
import {
  Client,
  StompSubscription
} from '@stomp/stompjs';

import { environment } from '../../../environments/environment';

import {
  Notification as NotificationService,
  IncomingNotification
} from './notification';

import {
  IncomingChatMessage,
  MessageSocketEvent,
  PresenceEvent,
  TypingEvent
} from '../../features/chat/models/chat.models';

interface DestinationWatcher {
  destination: string;
  callback: (rawBody: string) => void;
  subscription?: StompSubscription;
}

@Injectable({
  providedIn: 'root'
})
export class Websocket {

  private client?: Client;

  private readonly brokerURL = environment.websocketUrl;

  private readonly notificationService = inject(NotificationService);

  private readonly watchers = new Map<number, DestinationWatcher>();

  private watcherId = 0;

  private connectedToken: string | null = null;

  // Connect with JWT authentication
  connect(token: string): void {

    if (this.client?.active && this.connectedToken === token) {
      return;
    }

    // If token changed (e.g. email updated), recycle connection while preserving watchers.
    if (this.client?.active) {
      this.watchers.forEach(watcher => {
        watcher.subscription?.unsubscribe();
        watcher.subscription = undefined;
      });
      void this.client.deactivate();
    }

    this.connectedToken = token;

    this.client = new Client({
      brokerURL: this.brokerURL,

      connectHeaders: {
        Authorization: `Bearer ${token}`
      },

      reconnectDelay: 5000,

      onConnect: () => {
        // Restore active subscriptions after connection/reconnection.
        this.watchers.forEach(watcher => {
          this.subscribeWatcher(watcher);
        });
      },

      onStompError: (frame) => {
        console.error('STOMP error:', frame.headers['message']);
        console.error('STOMP details:', frame.body);
      },

      onWebSocketError: (error) => {
        console.error('WebSocket error:', error);
      }
    });

    this.client.activate();
  }

  // Subscribe to a destination
  subscribe(
    destination: string,
    callback: (message: string) => void
  ): StompSubscription | undefined {

    if (!this.client?.connected) {
      console.error('WebSocket is not connected');
      return undefined;
    }

    return this.client.subscribe(
      destination,
      message => callback(message.body)
    );
  }

  // Subscribe to notifications (reconnect-safe)
  watchNotifications(
    destination = '/user/queue/notifications'
  ): () => void {
    return this.watchDestination(destination, (body) => {
      try {
        const notification: IncomingNotification = JSON.parse(body);
        this.notificationService.addIncomingNotification(notification);
      } catch (error) {
        console.error('Invalid notification message:', error);
      }
    });
  }

  // Subscribe to notifications immediately
  subscribeToNotifications(
    destination: string
  ): StompSubscription | undefined {

    return this.subscribe(destination, (message) => {
      try {
        const notification: IncomingNotification = JSON.parse(message);

        this.notificationService.addIncomingNotification(notification);

      } catch (error) {
        console.error('Invalid notification message:', error);
      }
    });
  }

  // Subscribe to chat messages
  subscribeToMessages(
    destination: string,
    callback: (message: IncomingChatMessage) => void
  ): StompSubscription | undefined {

    return this.subscribe(destination, (message) => {
      try {
        const data: IncomingChatMessage = JSON.parse(message);
        callback(data);

      } catch (error) {
        console.error('Invalid chat message:', error);
      }
    });
  }

  // Subscribe to typed conversation events whenever the connection is available.
  // Automatically restores the subscription after reconnection.
  watchConversationEvents(
    destination: string,
    callback: (event: MessageSocketEvent) => void
  ): () => void {
    return this.watchDestination(destination, (body) => {
      try {
        const event: MessageSocketEvent = JSON.parse(body);
        callback(event);
      } catch (error) {
        console.error('Invalid conversation event:', error);
      }
    });
  }

  // Subscribe to global online presence updates (reconnect-safe).
  watchPresence(
    callback: (event: PresenceEvent) => void
  ): () => void {
    return this.watchDestination('/topic/presence', (body) => {
      try {
        const event: PresenceEvent = JSON.parse(body);
        callback(event);
      } catch (error) {
        console.error('Invalid presence event:', error);
      }
    });
  }

  // Subscribe to typing indicator events for a conversation (reconnect-safe).
  watchTyping(
    conversationId: string | number,
    callback: (event: TypingEvent) => void
  ): () => void {
    return this.watchDestination(
      `/topic/conversations/${conversationId}/typing`,
      (body) => {
        try {
          const event: TypingEvent = JSON.parse(body);
          callback(event);
        } catch (error) {
          console.error('Invalid typing event:', error);
        }
      }
    );
  }

  // Publish typing indicator state for a conversation.
  sendTyping(conversationId: string | number, isTyping: boolean): boolean {
    return this.send(`/app/conversations/${conversationId}/typing`, {
      isTyping
    });
  }

  // Kept for compatibility with callers expecting plain message payloads.
  watchMessages(
    destination: string,
    callback: (message: IncomingChatMessage) => void
  ): () => void {
    return this.watchDestination(destination, (body) => {
      try {
        const data: IncomingChatMessage = JSON.parse(body);
        callback(data);
      } catch (error) {
        console.error('Invalid chat message:', error);
      }
    });
  }

  private watchDestination(
    destination: string,
    callback: (rawBody: string) => void
  ): () => void {

    const id = ++this.watcherId;

    const watcher: DestinationWatcher = {
      destination,
      callback
    };

    this.watchers.set(id, watcher);

    if (this.client?.connected) {
      this.subscribeWatcher(watcher);
    }

    // Return cleanup function.
    return () => {
      watcher.subscription?.unsubscribe();
      this.watchers.delete(id);
    };
  }

  private subscribeWatcher(watcher: DestinationWatcher): void {

    if (!this.client?.connected) {
      return;
    }

    watcher.subscription?.unsubscribe();
    watcher.subscription = this.client.subscribe(
      watcher.destination,
      message => watcher.callback(message.body)
    );
  }

  // Send a message
  send(destination: string, body: unknown): boolean {

    if (!this.client?.connected) {
      return false;
    }

    this.client.publish({
      destination,
      body: JSON.stringify(body)
    });

    return true;
  }

  // Disconnect
  disconnect(): void {

    this.watchers.forEach(watcher => {
      watcher.subscription?.unsubscribe();
    });

    this.watchers.clear();
    this.connectedToken = null;

    if (this.client?.active) {
      void this.client.deactivate();
    }
  }

}
