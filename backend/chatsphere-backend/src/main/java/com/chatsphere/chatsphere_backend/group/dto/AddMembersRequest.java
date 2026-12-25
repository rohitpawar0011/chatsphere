package com.chatsphere.chatsphere_backend.group.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import lombok.AllArgsConstructor;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
public class AddMembersRequest {

    @NotEmpty(message = "At least one member ID is required")
    private List<
            @NotNull(message = "Member ID cannot be null")
            @Positive(message = "Member ID must be positive")
            Long
    > memberIds;
}
