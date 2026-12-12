
package com.chatsphere.chatsphere_backend.message.service;

import com.chatsphere.chatsphere_backend.conversation.entity.Conversation;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.message.entity.Message;
import com.chatsphere.chatsphere_backend.message.repository.MessageRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@RequiredArgsConstructor
@Transactional
public class MessageService {

    private final MessageRepository messageRepository;
    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository conversationMemberRepository;
    private final UserRepository userRepository;

    public MessageResponse sendMessage(String userEmail, Long conversationId, String content) {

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

        return toResponse(savedMessage);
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

        return toResponse(messageRepository.save(message));
    }

    public void deleteMessage(String userEmail, Long messageId) {

        User user = getUserByEmail(userEmail);

        Message message = getMessageById(messageId);

        if (!message.getSender().getId().equals(user.getId())) {
            throw new ResponseStatusException(
                    HttpStatus.FORBIDDEN, "You can only delete your own messages"
            );
        }

        if (!message.isDeleted()) {
            message.setDeleted(true);
            messageRepository.save(message);
        }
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

    private MessageResponse toResponse(Message message) {

        return MessageResponse.builder()
                .id(message.getId())
                .content(message.getContent())
                .senderId(message.getSender().getId())
                .senderName(message.getSender().getDisplayName())
                .senderProfilePicture(message.getSender().getProfilePicture())
                .conversationId(message.getConversation().getId())
                .createdAt(message.getCreatedAt())
                .updatedAt(message.getUpdatedAt())
                .deleted(message.isDeleted())
                .build();
    }
}
