package com.chatsphere.chatsphere_backend.group.dto;

import com.chatsphere.chatsphere_backend.conversation.entity.ConversationType;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
public class GroupDetailsResponse {

    private Long id;

    private String name;

    private ConversationType type;

    private Long createdById;

    private int memberCount;

    private List<GroupMemberResponse> members;

    private LocalDateTime createdAt;

    private LocalDateTime updatedAt;
}
