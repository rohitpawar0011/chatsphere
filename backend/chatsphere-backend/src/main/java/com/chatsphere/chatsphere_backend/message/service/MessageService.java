
package com.chatsphere.chatsphere_backend.message.service;

import com.chatsphere.chatsphere_backend.conversation.entity.Conversation;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.message.dto.MessageAttachmentResponse;
import com.chatsphere.chatsphere_backend.message.dto.MessageReceiptResponse;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.message.entity.Message;
import com.chatsphere.chatsphere_backend.message.entity.MessageReceipt;
import com.chatsphere.chatsphere_backend.message.repository.MessageAttachmentRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageReceiptRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
@Transactional
public class MessageService {

    private final MessageRepository messageRepository;
    private final MessageAttachmentRepository messageAttachmentRepository;
    private final MessageReceiptRepository messageReceiptRepository;
    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository conversationMemberRepository;
    private final UserRepository userRepository;

    public MessageResponse sendMessage(
            String userEmail,
            Long conversationId,
            String content
    ) {

        User sender = getUserByEmail(userEmail);

        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Conversation not found"
                ));

        checkMembership(conversationId, sender.getId());

        Message message = Message.builder()
                .content(content.trim())
                .sender(sender)
                .conversation(conversation)
                .build();

        Message savedMessage = messageRepository.save(message);

        // Create a receipt for every recipient except the sender.
        List<ConversationMember> members =
                conversationMemberRepository.findByConversationId(conversationId);

        List<MessageReceipt> receipts = new ArrayList<>();

        for (ConversationMember member : members) {

            User recipient = member.getUser();

            if (!recipient.getId().equals(sender.getId())) {

                MessageReceipt receipt = MessageReceipt.builder()
                        .message(savedMessage)
                        .recipient(recipient)
                        .build();

                receipts.add(receipt);
            }
        }

        if (!receipts.isEmpty()) {
            messageReceiptRepository.saveAll(receipts);
        }

        return toResponse(savedMessage);
    }

    // Mark a message as delivered for its intended recipient.
    // Returns empty when already delivered to avoid duplicate broadcasts.
    public Optional<MessageReceiptResponse> acknowledgeDelivery(
            String userEmail,
            Long messageId
    ) {

        User recipient = getUserByEmail(userEmail);

        MessageReceipt receipt = messageReceiptRepository
                .findByMessageIdAndRecipientId(
                        messageId,
                        recipient.getId()
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You are not an authorized recipient of this message"
                ));

        if (receipt.getDeliveredAt() != null) {
            return Optional.empty();
        }

        receipt.setDeliveredAt(LocalDateTime.now());
        messageReceiptRepository.save(receipt);

        Message message = receipt.getMessage();
        String status = computeStatus(message.getId());

        return Optional.of(MessageReceiptResponse.builder()
                .messageId(message.getId())
                .conversationId(message.getConversation().getId())
                .recipientId(recipient.getId())
                .status(status)
                .deliveredAt(receipt.getDeliveredAt())
                .readAt(receipt.getReadAt())
                .build());
    }

    // Mark a message as read (and delivered if not yet set) for its intended recipient.
    // Returns empty when already read to avoid duplicate broadcasts.
    public Optional<MessageReceiptResponse> acknowledgeRead(
            String userEmail,
            Long messageId
    ) {

        User recipient = getUserByEmail(userEmail);

        MessageReceipt receipt = messageReceiptRepository
                .findByMessageIdAndRecipientId(
                        messageId,
                        recipient.getId()
                )
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.FORBIDDEN,
                        "You are not an authorized recipient of this message"
                ));

        if (receipt.getReadAt() != null) {
            return Optional.empty();
        }

        LocalDateTime now = LocalDateTime.now();

        if (receipt.getDeliveredAt() == null) {
            receipt.setDeliveredAt(now);
        }

        receipt.setReadAt(now);
        messageReceiptRepository.save(receipt);

        Message message = receipt.getMessage();
        Long conversationId = message.getConversation().getId();

        conversationMemberRepository
                .findByConversationIdAndUserId(conversationId, recipient.getId())
                .ifPresent(member -> {
                    if (member.getLastReadAt() == null ||
                            message.getCreatedAt().isAfter(member.getLastReadAt())) {
                        member.setLastReadAt(message.getCreatedAt());
                        conversationMemberRepository.save(member);
                    }
                });

        String status = computeStatus(message.getId());

        return Optional.of(MessageReceiptResponse.builder()
                .messageId(message.getId())
                .conversationId(conversationId)
                .recipientId(recipient.getId())
                .status(status)
                .deliveredAt(receipt.getDeliveredAt())
                .readAt(receipt.getReadAt())
                .build());
    }

    @Transactional(readOnly = true)
    public Page<MessageResponse> getConversationMessages(
            String userEmail,
            Long conversationId,
            int page,
            int size
    ) {

        User user = getUserByEmail(userEmail);

        checkMembership(conversationId, user.getId());

        if (page < 0 || size < 1 || size > 100) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Invalid pagination parameters"
            );
        }

        return messageRepository
                .findByConversationIdAndDeletedFalseOrderByCreatedAtDesc(
                        conversationId,
                        PageRequest.of(page, size)
                )
                .map(this::toResponse);
    }

    public MessageResponse updateMessage(
            String userEmail,
            Long messageId,
            String content
    ) {

        User user = getUserByEmail(userEmail);

        Message message = getMessageById(messageId);

        if (!message.getSender().getId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "You can only edit your own messages"
            );
        }

        if (message.isDeleted()) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST, "Deleted messages cannot be edited"
            );
        }

        message.setContent(content.trim());

        return toResponse(messageRepository.saveAndFlush(message));
    }

    public MessageResponse deleteMessage(String userEmail, Long messageId) {

        User user = getUserByEmail(userEmail);

        Message message = getMessageById(messageId);

        if (!message.getSender().getId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "You can only delete your own messages"
            );
        }

        if (!message.isDeleted()) {
            message.setDeleted(true);
            message = messageRepository.saveAndFlush(message);
        }

        return MessageResponse.builder()
                .id(message.getId())
                .content("")
                .senderId(message.getSender().getId())
                .senderName(message.getSender().getDisplayName())
                .senderProfilePicture(message.getSender().getProfilePicture())
                .conversationId(message.getConversation().getId())
                .createdAt(message.getCreatedAt())
                .updatedAt(message.getUpdatedAt())
                .edited(false)
                .deleted(true)
                .status(computeStatus(message.getId()))
                .build();
    }

    private void checkMembership(Long conversationId, Long userId) {

        if (!conversationRepository.existsById(conversationId)) {
            throw new ResponseStatusException(
                    HttpStatus.NOT_FOUND, "Conversation not found"
            );
        }

        boolean isMember =
                conversationMemberRepository.existsByConversationIdAndUserId(
                        conversationId, userId
                );

        if (!isMember) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN,
                    "You are not a member of this conversation"
            );
        }
    }

    private User getUserByEmail(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "User not found"
                ));
    }

    private Message getMessageById(Long messageId) {
        return messageRepository.findById(messageId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND, "Message not found"
                ));
    }

    private String computeStatus(Long messageId) {
        List<MessageReceipt> receipts =
                messageReceiptRepository.findByMessageId(messageId);

        if (receipts.isEmpty()) {
            return "sent";
        }

        boolean allRead = receipts.stream()
                .allMatch(receipt -> receipt.getReadAt() != null);
        if (allRead) {
            return "read";
        }

        boolean allDelivered = receipts.stream()
                .allMatch(receipt -> receipt.getDeliveredAt() != null);
        if (allDelivered) {
            return "delivered";
        }

        return "sent";
    }

    private MessageResponse toResponse(Message message) {
        boolean edited = message.getUpdatedAt() != null &&
                message.getCreatedAt() != null &&
                message.getUpdatedAt().isAfter(message.getCreatedAt());

        List<MessageAttachmentResponse> attachments =
                messageAttachmentRepository.findByMessageId(message.getId())
                        .stream()
                        .map(AttachmentService::toAttachmentResponse)
                        .toList();

        return MessageResponse.builder()
                .id(message.getId())
                .content(message.getContent())
                .senderId(message.getSender().getId())
                .senderName(message.getSender().getDisplayName())
                .senderProfilePicture(message.getSender().getProfilePicture())
                .conversationId(message.getConversation().getId())
                .createdAt(message.getCreatedAt())
                .updatedAt(message.getUpdatedAt())
                .edited(edited)
                .deleted(message.isDeleted())
                .status(computeStatus(message.getId()))
                .attachments(attachments)
                .build();
    }
}
