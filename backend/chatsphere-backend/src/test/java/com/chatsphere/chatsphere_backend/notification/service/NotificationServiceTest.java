package com.chatsphere.chatsphere_backend.notification.service;

import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.notification.dto.NotificationResponse;
import com.chatsphere.chatsphere_backend.notification.entity.Notification;
import com.chatsphere.chatsphere_backend.notification.repository.NotificationRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.LocalDateTime;
import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock private NotificationRepository notificationRepository;
    @Mock private ConversationMemberRepository conversationMemberRepository;
    @Mock private UserRepository userRepository;
    @Mock private SimpMessagingTemplate messagingTemplate;
    @Mock private TransactionTemplate transactionTemplate;

    @Test
    void notifyNewMessage_skipsSenderAndDeduplicatesExistingNotification() {
        NotificationService service = new NotificationService(
                notificationRepository,
                conversationMemberRepository,
                userRepository,
                messagingTemplate,
                transactionTemplate
        );

        User sender = User.builder().id(1L).email("alice@example.com").displayName("Alice").build();
        User bob = User.builder().id(2L).email("bob@example.com").displayName("Bob").build();
        User carol = User.builder().id(3L).email("carol@example.com").displayName("Carol").build();

        when(transactionTemplate.execute(any())).thenAnswer(inv -> {
            TransactionCallback<?> cb = inv.getArgument(0);
            return cb.doInTransaction(mock(TransactionStatus.class));
        });

        when(conversationMemberRepository.findByConversationId(10L)).thenReturn(List.of(
                ConversationMember.builder().user(sender).build(),
                ConversationMember.builder().user(bob).build(),
                ConversationMember.builder().user(carol).build()
        ));

        when(notificationRepository.existsByRecipientIdAndMessageId(2L, 100L)).thenReturn(false);
        when(notificationRepository.existsByRecipientIdAndMessageId(3L, 100L)).thenReturn(true);
        when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> {
            Notification n = inv.getArgument(0);
            n.setId(55L);
            n.setCreatedAt(LocalDateTime.now());
            return n;
        });

        MessageResponse msg = MessageResponse.builder()
                .id(100L)
                .conversationId(10L)
                .senderId(1L)
                .senderName("Alice")
                .content("Hey everyone!")
                .build();

        service.notifyNewMessage(msg);

        verify(notificationRepository, times(1)).save(any(Notification.class));
        verify(messagingTemplate, times(1)).convertAndSendToUser(
                eq("bob@example.com"),
                eq("/queue/notifications"),
                any(NotificationResponse.class)
        );
        verify(messagingTemplate, never()).convertAndSendToUser(
                eq("alice@example.com"), anyString(), any()
        );
        verify(messagingTemplate, never()).convertAndSendToUser(
                eq("carol@example.com"), anyString(), any()
        );
    }
}
