package com.smartcare.caretaker.dto;

import jakarta.validation.constraints.Size;

public record SosTriggerRequest(
        Long caregiverId,
        @Size(max = 500) String message,
        @Size(max = 255) String locationLabel,
        Double latitude,
        Double longitude
) {
}
