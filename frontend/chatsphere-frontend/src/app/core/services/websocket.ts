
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
  IncomingChatMessage
} from '../../features/chat/models/chat.models';

interface MessageWatcher {
  destination: string;
  callback: (message: IncomingChatMessage) => void;
  subscription?: StompSubscription;
}

@Injectable({
  providedIn: 'root'
})
export class Websocket {

  private client!: Client;

  private readonly brokerURL = environment.websocketUrl;

  private readonly notificationService = inject(NotificationService);

  private readonly messageWatchers = new Map<number, MessageWatcher>();

  private watcherId = 0;

  // Connect with JWT authentication
  connect(token: string): void {

    if (this.client?.active) {
      return;
    }

    this.client = new Client({
      brokerURL: this.brokerURL,

      connectHeaders: {
        Authorization: `Bearer ${token}`
      },

      reconnectDelay: 5000,

      onConnect: () => {
        console.log('WebSocket connected successfully');

        // Restore active message subscriptions after connection/reconnection.
        this.messageWatchers.forEach(watcher => {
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

  // Subscribe to notifications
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

  // Subscribe to messages whenever the connection is available.
  // Automatically restores the subscription after reconnection.
  watchMessages(
    destination: string,
    callback: (message: IncomingChatMessage) => void
  ): () => void {

    const id = ++this.watcherId;

    const watcher: MessageWatcher = {
      destination,
      callback
    };

    this.messageWatchers.set(id, watcher);

    if (this.client?.connected) {
      this.subscribeWatcher(watcher);
    }

    // Return cleanup function.
    return () => {
      watcher.subscription?.unsubscribe();
      this.messageWatchers.delete(id);
    };
  }

  // Create an individual message subscription
  private subscribeWatcher(watcher: MessageWatcher): void {

    if (!this.client?.connected) {
      return;
    }

    watcher.subscription = this.client.subscribe(
      watcher.destination,
      message => {
        try {
          const data: IncomingChatMessage = JSON.parse(message.body);
          watcher.callback(data);

        } catch (error) {
          console.error('Invalid chat message:', error);
        }
      }
    );
  }

  // Send a message
  send(destination: string, body: unknown): boolean {

    if (!this.client?.connected) {
      console.error('WebSocket is not connected');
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

    this.messageWatchers.forEach(watcher => {
      watcher.subscription?.unsubscribe();
    });

    this.messageWatchers.clear();

    if (this.client?.active) {
      void this.client.deactivate();
    }
  }

}
