
package com.chatsphere.chatsphere_backend.conversation.controller;

import com.chatsphere.chatsphere_backend.conversation.dto.ConversationResponse;
import com.chatsphere.chatsphere_backend.conversation.dto.CreateGroupConversationRequest;
import com.chatsphere.chatsphere_backend.conversation.dto.CreatePrivateConversationRequest;
import com.chatsphere.chatsphere_backend.conversation.service.ConversationService;

import jakarta.validation.Valid;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/conversations")
@RequiredArgsConstructor
public class ConversationController {

    private final ConversationService conversationService;

    // Create a private conversation
    @PostMapping("/private")
    public ResponseEntity<ConversationResponse> createPrivateConversation(
            @Valid @RequestBody CreatePrivateConversationRequest request,
            Authentication authentication) {

        ConversationResponse response =
                conversationService.createPrivateConversation(
                        authentication.getName(),
                        request.getRecipientUserId()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // Create a group conversation
    @PostMapping("/group")
    public ResponseEntity<ConversationResponse> createGroupConversation(
            @Valid @RequestBody CreateGroupConversationRequest request,
            Authentication authentication) {

        ConversationResponse response =
                conversationService.createGroupConversation(
                        authentication.getName(),
                        request.getName(),
                        request.getMemberIds()
                );

        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(response);
    }

    // Get all conversations of the authenticated user
    @GetMapping
    public ResponseEntity<List<ConversationResponse>> getUserConversations(
            Authentication authentication) {

        List<ConversationResponse> conversations =
                conversationService.getUserConversations(
                        authentication.getName()
                );

        return ResponseEntity.ok(conversations);
    }

    // Check whether the authenticated user is a member
    @GetMapping("/{conversationId}/membership")
    public ResponseEntity<Boolean> checkMembership(
            @PathVariable Long conversationId,
            Authentication authentication) {

        boolean isMember = conversationService.isMember(
                conversationId,
                authentication.getName()
        );

        return ResponseEntity.ok(isMember);
    }
}
