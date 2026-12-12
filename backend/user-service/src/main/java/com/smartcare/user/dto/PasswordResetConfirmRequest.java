package com.smartcare.user.dto;

import com.smartcare.user.config.StrictStringDeserializer;
import com.smartcare.user.validation.BcryptMaxBytes;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * Request payload to confirm a password reset using a 6-digit email OTP.
 */
public record PasswordResetConfirmRequest(
        @JsonDeserialize(using = StrictStringDeserializer.class)
        @NotBlank(message = "Email is required")
        @Email(message = "Email must be a valid email address")
        @Size(max = 254, message = "Email must not exceed 254 characters")
        String email,

        @JsonDeserialize(using = StrictStringDeserializer.class)
        @NotBlank(message = "Verification OTP is required")
        @Pattern(regexp = "^[0-9]{6}$", message = "Verification OTP must be a 6-digit code")
        String otpCode,

        @JsonDeserialize(using = StrictStringDeserializer.class)
        @NotBlank(message = "New password is required")
        @Size(min = 8, message = "New password must be at least 8 characters")
        @BcryptMaxBytes(message = "Password must not exceed 72 UTF-8 bytes")
        String newPassword
) {
}
