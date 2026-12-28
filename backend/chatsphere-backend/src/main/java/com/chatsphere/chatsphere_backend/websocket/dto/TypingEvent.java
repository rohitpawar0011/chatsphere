package com.chatsphere.chatsphere_backend.websocket.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;

@Getter
@NoArgsConstructor
@AllArgsConstructor
public class TypingEvent {

    private Long conversationId;

    private Long userId;

    private String displayName;

    @JsonProperty("isTyping")
    private boolean isTyping;
}
