
package com.chatsphere.chatsphere_backend.message.controller;

import com.chatsphere.chatsphere_backend.message.dto.MessageEventType;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.message.dto.MessageSocketEvent;
import com.chatsphere.chatsphere_backend.message.dto.SendMessageRequest;
import com.chatsphere.chatsphere_backend.message.dto.UpdateMessageRequest;
import com.chatsphere.chatsphere_backend.message.service.AttachmentService;
import com.chatsphere.chatsphere_backend.message.service.MessageService;
import com.chatsphere.chatsphere_backend.notification.service.NotificationService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/messages")
@RequiredArgsConstructor
public class MessageController {

    private final MessageService messageService;
    private final AttachmentService attachmentService;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;

    // Send a message
    @PostMapping
    public ResponseEntity<MessageResponse> sendMessage(
            @Valid @RequestBody SendMessageRequest request,
            Authentication authentication
    ) {
        MessageResponse response = messageService.sendMessage(
                authentication.getName(),
                request.getConversationId(),
                request.getContent()
        );

        messagingTemplate.convertAndSend(
                "/topic/conversations/" + response.getConversationId(),
                MessageSocketEvent.ofMessage(
                        MessageEventType.MESSAGE_CREATED,
                        response
                )
        );

        notificationService.notifyNewMessage(response);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Upload a file/image attachment as a new message and broadcast over STOMP
    @PostMapping(value = "/attachments", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<MessageResponse> sendAttachment(
            @RequestParam("conversationId") Long conversationId,
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "content", required = false) String content,
            Authentication authentication
    ) {
        MessageResponse response = attachmentService.uploadAttachment(
                authentication.getName(),
                conversationId,
                file,
                content
        );

        messagingTemplate.convertAndSend(
                "/topic/conversations/" + response.getConversationId(),
                MessageSocketEvent.ofMessage(
                        MessageEventType.MESSAGE_CREATED,
                        response
                )
        );

        notificationService.notifyNewMessage(response);

        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Get conversation messages
    @GetMapping("/conversation/{conversationId}")
    public ResponseEntity<Page<MessageResponse>> getConversationMessages(
            @PathVariable Long conversationId,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            Authentication authentication
    ) {
        Page<MessageResponse> messages =
                messageService.getConversationMessages(
                        authentication.getName(),
                        conversationId,
                        page,
                        size
                );

        return ResponseEntity.ok(messages);
    }

    // Edit a message
    @PutMapping("/{messageId}")
    public ResponseEntity<MessageResponse> updateMessage(
            @PathVariable Long messageId,
            @Valid @RequestBody UpdateMessageRequest request,
            Authentication authentication
    ) {
        MessageResponse response = messageService.updateMessage(
                authentication.getName(),
                messageId,
                request.getContent()
        );

        messagingTemplate.convertAndSend(
                "/topic/conversations/" + response.getConversationId(),
                MessageSocketEvent.ofMessage(
                        MessageEventType.MESSAGE_UPDATED,
                        response
                )
        );

        return ResponseEntity.ok(response);
    }

    // Delete a message
    @DeleteMapping("/{messageId}")
    public ResponseEntity<Void> deleteMessage(
            @PathVariable Long messageId,
            Authentication authentication
    ) {
        MessageResponse response = messageService.deleteMessage(
                authentication.getName(),
                messageId
        );

        messagingTemplate.convertAndSend(
                "/topic/conversations/" + response.getConversationId(),
                MessageSocketEvent.ofMessage(
                        MessageEventType.MESSAGE_DELETED,
                        response
                )
        );

        return ResponseEntity.noContent().build();
    }

    // Mark a message as delivered for the authenticated recipient
    @PutMapping("/{messageId}/delivered")
    public ResponseEntity<Void> acknowledgeDelivery(
            @PathVariable Long messageId,
            Authentication authentication
    ) {
        messageService.acknowledgeDelivery(
                authentication.getName(),
                messageId
        ).ifPresent(receipt ->
                messagingTemplate.convertAndSend(
                        "/topic/conversations/" + receipt.getConversationId(),
                        MessageSocketEvent.ofReceipt(
                                MessageEventType.MESSAGE_DELIVERED,
                                receipt
                        )
                )
        );

        return ResponseEntity.noContent().build();
    }

    // Mark a message as read for the authenticated recipient
    @PutMapping("/{messageId}/read")
    public ResponseEntity<Void> acknowledgeRead(
            @PathVariable Long messageId,
            Authentication authentication
    ) {
        messageService.acknowledgeRead(
                authentication.getName(),
                messageId
        ).ifPresent(receipt ->
                messagingTemplate.convertAndSend(
                        "/topic/conversations/" + receipt.getConversationId(),
                        MessageSocketEvent.ofReceipt(
                                MessageEventType.MESSAGE_READ,
                                receipt
                        )
                )
        );

        return ResponseEntity.noContent().build();
    }
}
