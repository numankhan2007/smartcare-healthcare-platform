package com.smartcare.user.dto;

import com.smartcare.user.entity.Role;
import jakarta.validation.constraints.NotNull;

/**
 * Request payload for updating a user's platform role by an administrator.
 */
public record RoleUpdateRequest(
        @NotNull(message = "Role is required")
        Role role
) {
}
