package com.smartcare.caretaker.dto;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Caregiver registration request enforcing 15-75 age eligibility and safeguarding consent.
 */
public record CaregiverRequest(
        @NotBlank(message = "Caregiver name is required")
        @Size(max = 100)
        String fullName,

        @Min(value = 15, message = "Caregiver age must be at least 15 years")
        @Max(value = 75, message = "Caregiver age must not exceed 75 years")
        int age,

        @NotBlank(message = "Relationship is required")
        @Size(max = 60)
        String relationship,

        @NotBlank(message = "Phone number is required")
        @Pattern(
                regexp = "^[+]?[0-9][0-9\\s\\-()]{5,18}[0-9]$",
                message = "Enter a valid 7-20 character phone number"
        )
        String phoneNumber,

        @Email(message = "Email must be valid")
        @Size(max = 254)
        String email,

        @AssertTrue(message = "Caregiver consent and safeguarding acknowledgment is required")
        boolean consentAcknowledged,

        @Size(max = 300)
        String safeguardingNotes,

        boolean primaryContact
) {
}
