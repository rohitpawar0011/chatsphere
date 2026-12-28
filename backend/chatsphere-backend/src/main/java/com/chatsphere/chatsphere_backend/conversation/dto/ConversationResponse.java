
package com.chatsphere.chatsphere_backend.conversation.dto;

import com.chatsphere.chatsphere_backend.conversation.entity.ConversationType;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
public class ConversationResponse {

    private Long id;

    private String name;

    private ConversationType type;

    private Long createdById;

    private List<Long> memberIds;

    private String profilePicture;

    private boolean online;

    private LocalDateTime lastSeenAt;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
