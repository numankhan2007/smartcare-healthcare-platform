package com.smartcare.patient.dto;

import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

public record PatientProfileRequest(
        @Min(0) @Max(120) Integer age,
        @Size(max = 32) String gender,
        @Size(max = 12) String bloodGroup,
        @DecimalMin("30.0") @DecimalMax("260.0") Double heightCm,
        @DecimalMin("2.0") @DecimalMax("400.0") Double weightKg,
        @Size(max = 2000) String allergies,
        @Size(max = 2000) String chronicConditions,
        @Size(max = 2000) String emergencyNotes,
        @Size(max = 32) String preferredLanguage
) {
}
