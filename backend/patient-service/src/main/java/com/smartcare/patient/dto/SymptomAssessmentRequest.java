package com.smartcare.patient.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SymptomAssessmentRequest(
        @NotBlank @Size(max = 2000) String symptoms,
        @Min(0) @Max(120) Integer age,
        @Size(max = 100) String duration,
        @NotBlank @Size(max = 32) String severity,
        @NotBlank @Size(max = 100) String recommendedSpecialist,
        @NotBlank @Size(max = 32) String urgency,
        @Size(max = 2000) String possibleCategories,
        @Size(max = 2000) String guidanceSummary
) {
}
