package com.smartcare.user.dto;

import com.smartcare.user.config.StrictStringDeserializer;
import com.smartcare.user.validation.BcryptMaxBytes;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * Request payload for changing an authenticated user's password.
 */
public record ChangePasswordRequest(
        @JsonDeserialize(using = StrictStringDeserializer.class)
        @NotBlank(message = "Current password is required")
        String currentPassword,

        @JsonDeserialize(using = StrictStringDeserializer.class)
        @NotBlank(message = "New password is required")
        @Size(min = 8, message = "New password must be at least 8 characters")
        @BcryptMaxBytes(message = "New password must not exceed 72 UTF-8 bytes")
        String newPassword
) {
}
