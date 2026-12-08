package com.smartcare.user.dto;

import com.smartcare.user.config.StrictStringDeserializer;
import jakarta.validation.constraints.NotBlank;
import tools.jackson.databind.annotation.JsonDeserialize;

/**
 * Request payload for exchanging a Supabase Auth access token for a SmartCare platform JWT.
 */
public record SupabaseExchangeRequest(
        @JsonDeserialize(using = StrictStringDeserializer.class)
        @NotBlank(message = "Supabase access token is required")
        String supabaseAccessToken,

        @JsonDeserialize(using = StrictStringDeserializer.class)
        String fullName
) {
}
