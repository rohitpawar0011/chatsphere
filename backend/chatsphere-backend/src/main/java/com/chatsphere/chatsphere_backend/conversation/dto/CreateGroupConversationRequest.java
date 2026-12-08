
package com.chatsphere.chatsphere_backend.conversation.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
public class CreateGroupConversationRequest {

    @NotBlank(message = "Group name is required")
    @Size(max = 100, message = "Group name cannot exceed 100 characters")
    private String name;

    @NotEmpty(message = "At least one other member is required")
    private List<
            @NotNull(message = "Member ID cannot be null")
            @Positive(message = "Member ID must be positive")
            Long
    > memberIds;
}
