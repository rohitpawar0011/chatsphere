package com.chatsphere.chatsphere_backend.contact.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import jakarta.validation.constraints.Size;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AddContactRequest {

    @NotNull(message = "Contact user ID is required")
    @Positive(message = "Contact user ID must be positive")
    private Long contactUserId;

    @Size(max = 100, message = "Nickname cannot exceed 100 characters")
    private String nickname;
}
