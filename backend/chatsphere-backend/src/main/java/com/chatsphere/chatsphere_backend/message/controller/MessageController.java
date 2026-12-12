
package com.chatsphere.chatsphere_backend.message.controller;

import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.message.dto.SendMessageRequest;
import com.chatsphere.chatsphere_backend.message.dto.UpdateMessageRequest;
import com.chatsphere.chatsphere_backend.message.service.MessageService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;

import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/messages")
@RequiredArgsConstructor
public class MessageController {

    private final MessageService messageService;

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

        return ResponseEntity.ok(response);
    }

    // Delete a message
    @DeleteMapping("/{messageId}")
    public ResponseEntity<Void> deleteMessage(
            @PathVariable Long messageId,
            Authentication authentication
    ) {
        messageService.deleteMessage(
                authentication.getName(),
                messageId
        );

        return ResponseEntity.noContent().build();
    }
}
