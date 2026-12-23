
package com.chatsphere.chatsphere_backend.websocket;

import com.chatsphere.chatsphere_backend.message.dto.MessageEventType;
import com.chatsphere.chatsphere_backend.message.dto.MessageResponse;
import com.chatsphere.chatsphere_backend.message.dto.MessageSocketEvent;
import com.chatsphere.chatsphere_backend.message.dto.SendMessageRequest;
import com.chatsphere.chatsphere_backend.message.service.MessageService;
import com.chatsphere.chatsphere_backend.notification.service.NotificationService;

import lombok.RequiredArgsConstructor;

import org.springframework.http.HttpStatus;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Controller;
import org.springframework.web.server.ResponseStatusException;

import java.security.Principal;

@Controller
@RequiredArgsConstructor
public class MessageWebSocketController {

    private final MessageService messageService;
    private final NotificationService notificationService;
    private final SimpMessagingTemplate messagingTemplate;

    // Send a new message.
    @MessageMapping("/conversations/{conversationId}/messages")
    public void sendMessage(
            @DestinationVariable Long conversationId,
            SendMessageRequest request,
            Principal principal
    ) {

        if (principal == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        if (request.getConversationId() == null ||
                !request.getConversationId().equals(conversationId)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Conversation ID does not match destination"
            );
        }

        MessageResponse response = messageService.sendMessage(
                principal.getName(),
                conversationId,
                request.getContent()
        );

        messagingTemplate.convertAndSend(
                "/topic/conversations/" + conversationId,
                MessageSocketEvent.ofMessage(
                        MessageEventType.MESSAGE_CREATED,
                        response
                )
        );

        notificationService.notifyNewMessage(response);
    }

    // Acknowledge that a recipient has received a message.
    @MessageMapping("/messages/{messageId}/delivered")
    public void acknowledgeDelivery(
            @DestinationVariable Long messageId,
            Principal principal
    ) {

        if (principal == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        messageService.acknowledgeDelivery(
                principal.getName(),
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
    }

    // Acknowledge that a recipient has read a message.
    @MessageMapping("/messages/{messageId}/read")
    public void acknowledgeRead(
            @DestinationVariable Long messageId,
            Principal principal
    ) {

        if (principal == null) {
            throw new ResponseStatusException(
                    HttpStatus.UNAUTHORIZED,
                    "Authentication required"
            );
        }

        messageService.acknowledgeRead(
                principal.getName(),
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
    }
}
