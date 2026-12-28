package com.chatsphere.chatsphere_backend.websocket;

import com.chatsphere.chatsphere_backend.user.entity.User;
import com.chatsphere.chatsphere_backend.user.repository.UserRepository;
import com.chatsphere.chatsphere_backend.websocket.dto.PresenceEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.socket.messaging.SessionConnectEvent;
import org.springframework.web.socket.messaging.SessionDisconnectEvent;

import java.security.Principal;
import java.time.LocalDateTime;

@Component
@RequiredArgsConstructor
@Slf4j
public class PresenceEventListener {

    private static final String PRESENCE_TOPIC = "/topic/presence";

    private final PresenceService presenceService;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    @EventListener
    public void handleSessionConnect(SessionConnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        Principal principal = accessor.getUser();
        String sessionId = accessor.getSessionId();

        if (principal == null || sessionId == null) {
            return;
        }

        userRepository.findByEmail(principal.getName()).ifPresent(user -> {
            boolean wentOnline = presenceService.userConnected(user.getId(), sessionId);
            if (wentOnline) {
                log.debug("User {} went online (session {})", user.getId(), sessionId);
                messagingTemplate.convertAndSend(
                        PRESENCE_TOPIC,
                        new PresenceEvent(user.getId(), true, null)
                );
            }
        });
    }

    @EventListener
    @Transactional
    public void handleSessionDisconnect(SessionDisconnectEvent event) {
        StompHeaderAccessor accessor = StompHeaderAccessor.wrap(event.getMessage());
        String sessionId = accessor.getSessionId();

        if (sessionId == null) {
            return;
        }

        Long userId = presenceService.getUserIdBySession(sessionId);
        if (userId == null) {
            Principal principal = accessor.getUser();
            if (principal == null) {
                return;
            }
            userId = userRepository.findByEmail(principal.getName())
                    .map(User::getId)
                    .orElse(null);
        }

        if (userId == null) {
            return;
        }

        boolean wentOffline = presenceService.userDisconnected(userId, sessionId);
        if (wentOffline) {
            LocalDateTime lastSeenAt = LocalDateTime.now();
            final Long offlineUserId = userId;
            userRepository.findById(offlineUserId).ifPresent(user -> {
                user.setLastSeenAt(lastSeenAt);
                userRepository.save(user);
            });

            log.debug("User {} went offline (session {})", offlineUserId, sessionId);
            messagingTemplate.convertAndSend(
                    PRESENCE_TOPIC,
                    new PresenceEvent(offlineUserId, false, lastSeenAt)
            );
        }
    }
}
