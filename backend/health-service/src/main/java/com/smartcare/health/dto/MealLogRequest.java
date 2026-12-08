package com.smartcare.health.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

public record MealLogRequest(
        @NotBlank(message = "Meal type is required")
        @Size(max = 24)
        String mealType,

        @NotBlank(message = "Food items are required")
        @Size(max = 300)
        String foodItems,

        @Min(0) @Max(5000) Integer calories,
        Double proteinG,
        Double carbsG,
        Double fatG,
        Double fiberG,
        LocalDate loggedDate,
        @Size(max = 255) String notes
) {
}
