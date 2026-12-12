
package com.chatsphere.chatsphere_backend.message.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class SendMessageRequest {

    @NotNull(message = "Conversation ID is required")
    @Positive(message = "Conversation ID must be positive")
    private Long conversationId;

    @NotBlank(message = "Message content cannot be empty")
    @Size(max = 10000, message = "Message cannot exceed 10000 characters")
    private String content;
}
