package com.chatsphere.chatsphere_backend.websocket;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class PresenceServiceTest {

    private PresenceService presenceService;

    @BeforeEach
    void setUp() {
        presenceService = new PresenceService();
    }

    @Test
    void multiTabConnectAndDisconnect_remainsOnlineUntilLastSessionCloses() {
        // First tab connects -> transitions offline to online
        assertTrue(presenceService.userConnected(1L, "sess-1"));
        assertTrue(presenceService.isOnline(1L));
        assertEquals(Set.of(1L), presenceService.getOnlineUserIds());

        // Second tab connects -> already online, no duplicate transition
        assertFalse(presenceService.userConnected(1L, "sess-2"));
        assertTrue(presenceService.isOnline(1L));
        assertEquals(1L, presenceService.getUserIdBySession("sess-2"));

        // First tab closes -> still online because sess-2 is active
        assertFalse(presenceService.userDisconnected(1L, "sess-1"));
        assertTrue(presenceService.isOnline(1L));
        assertNull(presenceService.getUserIdBySession("sess-1"));

        // Second (last) tab closes -> transitions online to offline
        assertTrue(presenceService.userDisconnected(1L, "sess-2"));
        assertFalse(presenceService.isOnline(1L));
        assertTrue(presenceService.getOnlineUserIds().isEmpty());
        assertNull(presenceService.getUserIdBySession("sess-2"));
    }

    @Test
    void multipleUsers_areTrackedIndependently() {
        assertTrue(presenceService.userConnected(1L, "u1-s1"));
        assertTrue(presenceService.userConnected(2L, "u2-s1"));

        assertEquals(Set.of(1L, 2L), presenceService.getOnlineUserIds());

        assertTrue(presenceService.userDisconnected(1L, "u1-s1"));
        assertFalse(presenceService.isOnline(1L));
        assertTrue(presenceService.isOnline(2L));
        assertEquals(Set.of(2L), presenceService.getOnlineUserIds());
    }

    @Test
    void disconnectingUnknownSession_returnsFalseSafely() {
        assertFalse(presenceService.userDisconnected(99L, "unknown-session"));
        assertFalse(presenceService.isOnline(99L));
    }

    @Test
    void invalidInputs_areIgnoredSafely() {
        assertFalse(presenceService.userConnected(null, "sess-1"));
        assertFalse(presenceService.userConnected(1L, "   "));
        assertFalse(presenceService.userDisconnected(null, "sess-1"));
        assertFalse(presenceService.userDisconnected(1L, null));
        assertFalse(presenceService.isOnline(null));
    }
}
