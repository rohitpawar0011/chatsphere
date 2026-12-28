package com.chatsphere.chatsphere_backend.websocket;

import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;

@Service
public class PresenceService {

    private final ConcurrentHashMap<Long, Set<String>> userSessions = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<String, Long> sessionToUser = new ConcurrentHashMap<>();

    /**
     * Registers a WebSocket session for a user.
     *
     * @return true if the user transitioned from offline to online
     */
    public boolean userConnected(Long userId, String sessionId) {
        if (userId == null || sessionId == null || sessionId.isBlank()) {
            return false;
        }

        AtomicBoolean wentOnline = new AtomicBoolean(false);
        userSessions.compute(userId, (id, sessions) -> {
            if (sessions == null || sessions.isEmpty()) {
                sessions = ConcurrentHashMap.newKeySet();
                wentOnline.set(true);
            }
            sessions.add(sessionId);
            return sessions;
        });

        sessionToUser.put(sessionId, userId);
        return wentOnline.get();
    }

    /**
     * Unregisters a WebSocket session for a user.
     *
     * @return true if the user transitioned from online to offline (last tab closed)
     */
    public boolean userDisconnected(Long userId, String sessionId) {
        if (userId == null || sessionId == null || sessionId.isBlank()) {
            return false;
        }

        sessionToUser.remove(sessionId, userId);
        AtomicBoolean wentOffline = new AtomicBoolean(false);

        userSessions.computeIfPresent(userId, (id, sessions) -> {
            sessions.remove(sessionId);
            if (sessions.isEmpty()) {
                wentOffline.set(true);
                return null;
            }
            return sessions;
        });

        return wentOffline.get();
    }

    public Long getUserIdBySession(String sessionId) {
        if (sessionId == null) {
            return null;
        }
        return sessionToUser.get(sessionId);
    }

    public boolean isOnline(Long userId) {
        if (userId == null) {
            return false;
        }
        Set<String> sessions = userSessions.get(userId);
        return sessions != null && !sessions.isEmpty();
    }

    public Set<Long> getOnlineUserIds() {
        return Collections.unmodifiableSet(Set.copyOf(userSessions.keySet()));
    }
}
