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
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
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
            pushToUser(item.recipientEmail(), item.response());
        }
    }

    // Create, persist, and immediately push a real-time notification to a user.
    public NotificationResponse createAndPushNotification(
            User recipient,
            NotificationType type,
            String title,
            String message,
            Long referenceId,
            Long conversationId
    ) {
        Notification notification = Notification.builder()
                .recipient(recipient)
                .type(type)
                .title(title)
                .message(message)
                .referenceId(referenceId)
                .conversationId(conversationId)
                .build();

        Notification saved = notificationRepository.save(notification);
        NotificationResponse response = toResponse(saved);
        pushToUser(recipient.getEmail(), response);
        return response;
    }

    public void notifyGroupInvite(
            User recipient,
            String groupName,
            Long groupId,
            String addedByName
    ) {
        createAndPushNotification(
                recipient,
                NotificationType.GROUP_INVITE,
                "Added to " + groupName,
                addedByName + " added you to the group \"" + groupName + "\".",
                groupId,
                groupId
        );
    }

    public void notifyContactAdded(
            User recipient,
            String addedByName,
            Long addedByUserId
    ) {
        createAndPushNotification(
                recipient,
                NotificationType.CONTACT_ADDED,
                "New contact",
                addedByName + " added you to their contacts.",
                addedByUserId,
                null
        );
    }

    private List<PendingPush> saveMessageNotifications(MessageResponse messageResponse) {
        List<ConversationMember> members =
                conversationMemberRepository.findByConversationId(
                        messageResponse.getConversationId()
                );

        String preview = buildPreview(messageResponse);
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
                    .type(NotificationType.NEW_MESSAGE)
                    .title(title)
                    .message(preview)
                    .referenceId(messageResponse.getConversationId())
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

    @Transactional(readOnly = true)
    public List<NotificationResponse> getUserNotifications(
            String userEmail,
            int page,
            int size
    ) {
        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Invalid pagination parameters"
            );
        }

        User user = getUserByEmail(userEmail);

        return notificationRepository
                .findByRecipientIdOrderByCreatedAtDesc(
                        user.getId(),
                        PageRequest.of(page, size)
                )
                .getContent()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public long getUnreadCount(String userEmail) {
        User user = getUserByEmail(userEmail);
        return notificationRepository.countByRecipientIdAndReadFalse(user.getId());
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

    private void pushToUser(String recipientEmail, NotificationResponse response) {
        messagingTemplate.convertAndSendToUser(
                recipientEmail,
                "/queue/notifications",
                response
        );
    }

    private String buildPreview(MessageResponse messageResponse) {
        String content = messageResponse.getContent();
        if (content != null && !content.isBlank()) {
            String trimmed = content.trim();
            if (trimmed.length() <= MAX_PREVIEW_LENGTH) {
                return trimmed;
            }
            return trimmed.substring(0, MAX_PREVIEW_LENGTH - 3) + "...";
        }

        if (messageResponse.getAttachments() != null &&
                !messageResponse.getAttachments().isEmpty()) {
            return "Sent an attachment: " +
                    messageResponse.getAttachments().get(0).getOriginalFileName();
        }

        return "";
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
                .type(notification.getType())
                .title(notification.getTitle())
                .message(notification.getMessage())
                .referenceId(notification.getReferenceId())
                .conversationId(notification.getConversationId())
                .messageId(notification.getMessageId())
                .read(notification.isRead())
                .createdAt(notification.getCreatedAt())
                .build();
    }
}
