
package com.chatsphere.chatsphere_backend.websocket;

import com.chatsphere.chatsphere_backend.conversation.repository.ConversationMemberRepository;
import com.chatsphere.chatsphere_backend.security.JwtService;
import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;

import lombok.RequiredArgsConstructor;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;

import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;

import org.springframework.stereotype.Component;

import java.security.Principal;

@Component
@RequiredArgsConstructor
public class JwtChannelInterceptor implements ChannelInterceptor {

    private final JwtService jwtService;
    private final UserDetailsService userDetailsService;
    private final UserRepository userRepository;
    private final ConversationMemberRepository conversationMemberRepository;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {

        StompHeaderAccessor accessor =
                MessageHeaderAccessor.getAccessor(
                        message, StompHeaderAccessor.class
                );

        if (accessor == null) {
            return message;
        }

        // Authenticate the client during STOMP CONNECT.
        if (StompCommand.CONNECT.equals(accessor.getCommand())) {

            String authorizationHeader =
                    accessor.getFirstNativeHeader("Authorization");

            if (authorizationHeader == null ||
                    !authorizationHeader.startsWith("Bearer ")) {
                throw new AccessDeniedException(
                        "Missing or invalid Authorization header"
                );
            }

            String token = authorizationHeader.substring(7);

            if (!jwtService.isTokenValid(token)) {
                throw new AccessDeniedException("Invalid JWT token");
            }

            String email = jwtService.extractEmail(token);

            UserDetails userDetails =
                    userDetailsService.loadUserByUsername(email);

            UsernamePasswordAuthenticationToken authentication =
                    new UsernamePasswordAuthenticationToken(
                            userDetails,
                            null,
                            userDetails.getAuthorities()
                    );

            accessor.setUser(authentication);
        }

        // Allow only authorized application destinations.
        if (StompCommand.SEND.equals(accessor.getCommand())) {

            Principal principal = accessor.getUser();

            if (principal == null) {
                throw new AccessDeniedException(
                        "Authentication required"
                );
            }

            String destination = accessor.getDestination();

            boolean isMessageDestination =
                    destination != null &&
                    destination.matches(
                            "/app/conversations/\\d+/messages"
                    );

            boolean isDeliveryAcknowledgementDestination =
                    destination != null &&
                    destination.matches(
                            "/app/messages/\\d+/delivered"
                    );

            boolean isReadAcknowledgementDestination =
                    destination != null &&
                    destination.matches(
                            "/app/messages/\\d+/read"
                    );

            boolean isTypingDestination =
                    destination != null &&
                    destination.matches(
                            "/app/conversations/\\d+/typing"
                    );

            if (!isMessageDestination &&
                    !isDeliveryAcknowledgementDestination &&
                    !isReadAcknowledgementDestination &&
                    !isTypingDestination) {
                throw new AccessDeniedException(
                        "Send destination not allowed"
                );
            }
        }

        // Allow subscriptions only to authorized conversation topics or user notifications.
        if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {

            Principal principal = accessor.getUser();

            if (principal == null) {
                throw new AccessDeniedException(
                        "Authentication required"
                );
            }

            String destination = accessor.getDestination();

            if ("/user/queue/notifications".equals(destination) ||
                    "/topic/presence".equals(destination)) {
                return message;
            }

            if (destination == null) {
                throw new AccessDeniedException(
                        "Subscription destination not allowed"
                );
            }

            Long conversationId;
            if (destination.matches("/topic/conversations/\\d+")) {
                conversationId = Long.parseLong(
                        destination.substring("/topic/conversations/".length())
                );
            } else if (destination.matches("/topic/conversations/\\d+/typing")) {
                String trimmed = destination.substring("/topic/conversations/".length());
                conversationId = Long.parseLong(
                        trimmed.substring(0, trimmed.indexOf('/'))
                );
            } else {
                throw new AccessDeniedException(
                        "Subscription destination not allowed"
                );
            }

            User user = userRepository.findByEmail(principal.getName())
                    .orElseThrow(() -> new AccessDeniedException(
                            "User not found"
                    ));

            boolean isMember =
                    conversationMemberRepository
                            .existsByConversationIdAndUserId(
                                    conversationId,
                                    user.getId()
                            );

            if (!isMember) {
                throw new AccessDeniedException(
                        "You are not a member of this conversation"
                );
            }
        }

        return message;
    }
}
