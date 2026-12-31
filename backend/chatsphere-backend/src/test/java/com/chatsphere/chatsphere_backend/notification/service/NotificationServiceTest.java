package com.chatsphere.chatsphere_backend.notification.service;

import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.notification.dto.NotificationResponse;
import com.chatsphere.chatsphere_backend.notification.entity.Notification;
import com.chatsphere.chatsphere_backend.notification.entity.NotificationType;
import com.chatsphere.chatsphere_backend.notification.repository.NotificationRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.transaction.TransactionStatus;
import org.springframework.transaction.support.TransactionCallback;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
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

    private NotificationService service;
    private User alice;
    private User bob;

    @BeforeEach
    void setUp() {
        service = new NotificationService(
                notificationRepository,
                conversationMemberRepository,
                userRepository,
                messagingTemplate,
                transactionTemplate
        );

        alice = User.builder().id(1L).email("alice@example.com").displayName("Alice").build();
        bob = User.builder().id(2L).email("bob@example.com").displayName("Bob").build();
    }

    @Test
    void notifyNewMessage_skipsSenderAndDeduplicatesExistingNotification() {
        User carol = User.builder().id(3L).email("carol@example.com").displayName("Carol").build();

        when(transactionTemplate.execute(any())).thenAnswer(inv -> {
            TransactionCallback<?> cb = inv.getArgument(0);
            return cb.doInTransaction(mock(TransactionStatus.class));
        });

        when(conversationMemberRepository.findByConversationId(10L)).thenReturn(List.of(
                ConversationMember.builder().user(alice).build(),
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

    @Test
    void createAndPushNotification_persistsAndSendsOverWebSocket() {
        when(notificationRepository.save(any(Notification.class))).thenAnswer(inv -> {
            Notification n = inv.getArgument(0);
            n.setId(12L);
            n.setCreatedAt(LocalDateTime.now());
            return n;
        });

        NotificationResponse response = service.createAndPushNotification(
                bob,
                NotificationType.GROUP_INVITE,
                "Added to Core Team",
                "Alice added you to Core Team.",
                42L,
                42L
        );

        assertEquals(12L, response.getId());
        assertEquals(NotificationType.GROUP_INVITE, response.getType());
        assertEquals(42L, response.getReferenceId());
        assertFalse(response.isRead());
        verify(messagingTemplate).convertAndSendToUser(
                eq("bob@example.com"),
                eq("/queue/notifications"),
                eq(response)
        );
    }

    @Test
    void markAsRead_checksRecipientOwnership() {
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(notificationRepository.findByIdAndRecipientId(99L, 2L))
                .thenReturn(Optional.empty());

        ResponseStatusException ex = assertThrows(
                ResponseStatusException.class,
                () -> service.markAsRead("bob@example.com", 99L)
        );
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatusCode());
        verify(notificationRepository, never()).save(any());
    }

    @Test
    void markAllAsRead_andUnreadCount_workForRecipient() {
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(bob));
        when(notificationRepository.countByRecipientIdAndReadFalse(2L)).thenReturn(3L);
        when(notificationRepository.findByRecipientIdOrderByCreatedAtDesc(2L, PageRequest.of(0, 10)))
                .thenReturn(new PageImpl<>(List.of(
                        Notification.builder()
                                .id(1L)
                                .recipient(bob)
                                .type(NotificationType.CONTACT_ADDED)
                                .title("New contact")
                                .message("Alice added you.")
                                .read(false)
                                .createdAt(LocalDateTime.now())
                                .build()
                )));

        assertEquals(3L, service.getUnreadCount("bob@example.com"));
        assertEquals(1, service.getUserNotifications("bob@example.com", 0, 10).size());

        service.markAllAsRead("bob@example.com");
        verify(notificationRepository).markAllAsReadByRecipientId(2L);
    }
}
