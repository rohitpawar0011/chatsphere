package com.chatsphere.chatsphere_backend.websocket.dto;

import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class PresenceEvent {

    private Long userId;

    private boolean online;

    private LocalDateTime lastSeenAt;
}
