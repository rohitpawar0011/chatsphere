package com.chatsphere.chatsphere_backend.notification.service;

import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.notification.dto.NotificationResponse;
import com.chatsphere.chatsphere_backend.notification.entity.Notification;
import com.chatsphere.chatsphere_backend.notification.repository.NotificationRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NotificationService {

    private static final int MAX_PREVIEW_LENGTH = 120;

    private record PendingPush(String recipientEmail, NotificationResponse response) {}

    private final NotificationRepository notificationRepository;
    private final ConversationMemberRepository conversationMemberRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final TransactionTemplate transactionTemplate;

    public void notifyNewMessage(MessageResponse messageResponse) {
        List<PendingPush> pending = transactionTemplate.execute(
                status -> saveMessageNotifications(messageResponse)
        );

        if (pending == null) {
            return;
        }

        for (PendingPush item : pending) {
            messagingTemplate.convertAndSendToUser(
                    item.recipientEmail(),
                    "/queue/notifications",
                    item.response()
            );
        }
    }

    private List<PendingPush> saveMessageNotifications(MessageResponse messageResponse) {
        List<ConversationMember> members =
                conversationMemberRepository.findByConversationId(
                        messageResponse.getConversationId()
                );

        String preview = buildPreview(messageResponse.getContent());
        String title = "New message from " + messageResponse.getSenderName();
        List<PendingPush> pending = new ArrayList<>();

        for (ConversationMember member : members) {
            User recipient = member.getUser();

            if (recipient.getId().equals(messageResponse.getSenderId())) {
                continue;
            }

            if (notificationRepository.existsByRecipientIdAndMessageId(
                    recipient.getId(),
                    messageResponse.getId()
            )) {
                continue;
            }

            Notification notification = Notification.builder()
                    .recipient(recipient)
                    .title(title)
                    .message(preview)
                    .conversationId(messageResponse.getConversationId())
                    .messageId(messageResponse.getId())
                    .build();

            Notification saved = notificationRepository.save(notification);
            pending.add(new PendingPush(recipient.getEmail(), toResponse(saved)));
        }

        return pending.isEmpty() ? Collections.emptyList() : pending;
    }

    @Transactional(readOnly = true)
    public List<NotificationResponse> getUserNotifications(String userEmail) {
        User user = getUserByEmail(userEmail);

        return notificationRepository
                .findByRecipientIdOrderByCreatedAtDesc(user.getId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public NotificationResponse markAsRead(String userEmail, Long notificationId) {
        User user = getUserByEmail(userEmail);

        Notification notification = notificationRepository
                .findByIdAndRecipientId(notificationId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Notification not found"
                ));

        if (!notification.isRead()) {
            notification.setRead(true);
            notification = notificationRepository.save(notification);
        }

        return toResponse(notification);
    }

    @Transactional
    public void markAllAsRead(String userEmail) {
        User user = getUserByEmail(userEmail);
        notificationRepository.markAllAsReadByRecipientId(user.getId());
    }

    @Transactional
    public void deleteNotification(String userEmail, Long notificationId) {
        User user = getUserByEmail(userEmail);

        Notification notification = notificationRepository
                .findByIdAndRecipientId(notificationId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Notification not found"
                ));

        notificationRepository.delete(notification);
    }

    @Transactional
    public void clearAll(String userEmail) {
        User user = getUserByEmail(userEmail);
        notificationRepository.deleteByRecipientId(user.getId());
    }

    private String buildPreview(String content) {
        if (content == null) {
            return "";
        }

        String trimmed = content.trim();
        if (trimmed.length() <= MAX_PREVIEW_LENGTH) {
            return trimmed;
        }

        return trimmed.substring(0, MAX_PREVIEW_LENGTH - 3) + "...";
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    private NotificationResponse toResponse(Notification notification) {
        return NotificationResponse.builder()
                .id(notification.getId())
                .title(notification.getTitle())
                .message(notification.getMessage())
                .conversationId(notification.getConversationId())
                .messageId(notification.getMessageId())
                .read(notification.isRead())
                .createdAt(notification.getCreatedAt())
                .build();
    }
}
