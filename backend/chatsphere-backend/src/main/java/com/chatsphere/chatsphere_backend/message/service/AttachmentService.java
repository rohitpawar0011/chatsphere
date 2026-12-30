package com.chatsphere.chatsphere_backend.message.service;

import com.chatsphere.chatsphere_backend.common.service.FileStorageService;
import com.chatsphere.chatsphere_backend.conversation.entity.Conversation;
import com.chatsphere.chatsphere_backend.conversation.entity.ConversationMember;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.conversation.repository.ConversationRepository;
import com.chatsphere.chatsphere_backend.message.dto.MessageAttachmentResponse;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.message.entity.Message;
import com.chatsphere.chatsphere_backend.message.entity.MessageAttachment;
import com.chatsphere.chatsphere_backend.message.entity.MessageReceipt;
import com.chatsphere.chatsphere_backend.message.repository.MessageAttachmentRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageReceiptRepository;
import com.chatsphere.chatsphere_backend.message.repository.MessageRepository;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional
public class AttachmentService {

    private final FileStorageService fileStorageService;
    private final MessageRepository messageRepository;
    private final MessageAttachmentRepository messageAttachmentRepository;
    private final MessageReceiptRepository messageReceiptRepository;
    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository conversationMemberRepository;
    private final UserRepository userRepository;

    // Upload a file attachment, create its message & receipts, and return the full message DTO
    public MessageResponse uploadAttachment(
            String userEmail,
            Long conversationId,
            MultipartFile file,
            String content
    ) {
        User sender = getUserByEmail(userEmail);

        Conversation conversation = conversationRepository.findById(conversationId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Conversation not found"
                ));

        requireMembership(conversationId, sender.getId());

        FileStorageService.StoredFile stored = fileStorageService.store(file);

        try {
            String messageContent = content == null ? "" : content.trim();

            Message message = Message.builder()
                    .content(messageContent)
                    .sender(sender)
                    .conversation(conversation)
                    .build();

            Message savedMessage = messageRepository.save(message);

            MessageAttachment attachment = MessageAttachment.builder()
                    .message(savedMessage)
                    .originalFileName(stored.originalFileName())
                    .storedFileName(stored.storedFileName())
                    .contentType(stored.contentType())
                    .fileSize(stored.fileSize())
                    .url("/api/attachments/pending/download")
                    .build();

            MessageAttachment savedAttachment = messageAttachmentRepository.save(attachment);
            savedAttachment.setUrl("/api/attachments/" + savedAttachment.getId() + "/download");
            savedAttachment = messageAttachmentRepository.save(savedAttachment);

            // Create receipts for all other members in the conversation
            List<ConversationMember> members =
                    conversationMemberRepository.findByConversationId(conversationId);
            List<MessageReceipt> receipts = new ArrayList<>();

            for (ConversationMember member : members) {
                User recipient = member.getUser();
                if (!recipient.getId().equals(sender.getId())) {
                    receipts.add(MessageReceipt.builder()
                            .message(savedMessage)
                            .recipient(recipient)
                            .build());
                }
            }

            if (!receipts.isEmpty()) {
                messageReceiptRepository.saveAll(receipts);
            }

            return MessageResponse.builder()
                    .id(savedMessage.getId())
                    .content(savedMessage.getContent())
                    .senderId(sender.getId())
                    .senderName(sender.getDisplayName())
                    .senderProfilePicture(sender.getProfilePicture())
                    .conversationId(conversationId)
                    .createdAt(savedMessage.getCreatedAt())
                    .updatedAt(savedMessage.getUpdatedAt())
                    .edited(false)
                    .deleted(false)
                    .status("sent")
                    .attachments(List.of(toAttachmentResponse(savedAttachment)))
                    .build();
        } catch (RuntimeException ex) {
            fileStorageService.deleteIfExists(stored.storedFileName());
            throw ex;
        }
    }

    // Authorize membership and load attachment file for download
    @Transactional(readOnly = true)
    public AttachmentDownload loadAttachmentForDownload(
            String userEmail,
            Long attachmentId
    ) {
        User user = getUserByEmail(userEmail);

        MessageAttachment attachment = messageAttachmentRepository.findById(attachmentId)
                .orElseThrow(() -> new ResponseStatusException(
                        HttpStatus.NOT_FOUND,
                        "Attachment not found"
                ));

        Long conversationId = attachment.getMessage().getConversation().getId();
        requireMembership(conversationId, user.getId());

        Resource resource = fileStorageService.loadAsResource(attachment.getStoredFileName());
        return new AttachmentDownload(resource, attachment);
    }

    public static MessageAttachmentResponse toAttachmentResponse(MessageAttachment attachment) {
        return MessageAttachmentResponse.builder()
                .id(attachment.getId())
                .originalFileName(attachment.getOriginalFileName())
                .contentType(attachment.getContentType())
                .fileSize(attachment.getFileSize())
                .url(attachment.getUrl())
                .createdAt(attachment.getCreatedAt())
                .build();
    }

    private void requireMembership(Long conversationId, Long userId) {
        boolean isMember = conversationMemberRepository
                .existsByConversationIdAndUserId(conversationId, userId);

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
                        HttpStatus.NOT_FOUND,
                        "User not found"
                ));
    }

    public record AttachmentDownload(
            Resource resource,
            MessageAttachment attachment
    ) {}
}
