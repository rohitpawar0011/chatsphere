
package com.chatsphere.chatsphere_backend.message.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UpdateMessageRequest {

    @NotBlank(message = "Message content cannot be empty")
    @Size(max = 10000, message = "Message cannot exceed 10000 characters")
    private String content;
}
