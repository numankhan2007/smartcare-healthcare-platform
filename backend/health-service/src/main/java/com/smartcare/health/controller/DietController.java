package com.smartcare.health.controller;

import com.smartcare.health.dto.MealLogRequest;
import com.smartcare.health.entity.MealLog;
import com.smartcare.health.repository.MealLogRepository;
import com.smartcare.health.service.NutritionEstimator;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/diet")
public class DietController {

    private final MealLogRepository mealLogRepository;

    public DietController(MealLogRepository mealLogRepository) {
        this.mealLogRepository = mealLogRepository;
    }

    @GetMapping("/estimate")
    public ResponseEntity<NutritionEstimator.MacroEstimate> estimate(@RequestParam String q) {
        return ResponseEntity.ok(NutritionEstimator.estimate(q));
    }

    @GetMapping("/meals")
    public ResponseEntity<List<MealLog>> getMeals(
            Authentication auth,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        LocalDate target = date != null ? date : LocalDate.now();
        return ResponseEntity.ok(mealLogRepository.findByUserIdAndLoggedDateOrderByCreatedAtAsc(userId, target));
    }

    @PostMapping("/meals")
    @Transactional
    public ResponseEntity<MealLog> logMeal(
            Authentication auth,
            @Valid @RequestBody MealLogRequest req
    ) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        NutritionEstimator.MacroEstimate est = NutritionEstimator.estimate(req.foodItems());

        MealLog log = new MealLog();
        log.setUserId(userId);
        log.setMealType(req.mealType().trim().toUpperCase(Locale.ROOT));
        log.setFoodItems(req.foodItems().trim());
        log.setCalories(req.calories() != null && req.calories() > 0 ? req.calories() : est.calories());
        log.setProteinG(req.proteinG() != null && req.proteinG() >= 0 ? req.proteinG() : est.proteinG());
        log.setCarbsG(req.carbsG() != null && req.carbsG() >= 0 ? req.carbsG() : est.carbsG());
        log.setFatG(req.fatG() != null && req.fatG() >= 0 ? req.fatG() : est.fatG());
        log.setFiberG(req.fiberG() != null && req.fiberG() >= 0 ? req.fiberG() : est.fiberG());
        log.setLoggedDate(req.loggedDate() != null ? req.loggedDate() : LocalDate.now());
        log.setNotes(req.notes());

        return ResponseEntity.status(HttpStatus.CREATED).body(mealLogRepository.save(log));
    }

    @DeleteMapping("/meals/{id}")
    @Transactional
    public ResponseEntity<Void> deleteMeal(Authentication auth, @PathVariable Long id) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        return mealLogRepository.findById(id)
                .map(meal -> {
                    if (!meal.getUserId().equals(userId)) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).<Void>build();
                    }
                    mealLogRepository.delete(meal);
                    return ResponseEntity.noContent().<Void>build();
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> getDailySummary(
            Authentication auth,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(defaultValue = "2000") int targetCalories
    ) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        LocalDate target = date != null ? date : LocalDate.now();
        List<MealLog> meals = mealLogRepository.findByUserIdAndLoggedDateOrderByCreatedAtAsc(userId, target);

        int totalCal = meals.stream().mapToInt(MealLog::getCalories).sum();
        double totalProtein = round1(meals.stream().mapToDouble(MealLog::getProteinG).sum());
        double totalCarbs = round1(meals.stream().mapToDouble(MealLog::getCarbsG).sum());
        double totalFat = round1(meals.stream().mapToDouble(MealLog::getFatG).sum());
        double totalFiber = round1(meals.stream().mapToDouble(MealLog::getFiberG).sum());

        Map<String, Integer> byMealType = new LinkedHashMap<>();
        for (String slot : List.of("BREAKFAST", "LUNCH", "DINNER", "SNACK")) {
            byMealType.put(slot, meals.stream()
                    .filter(m -> m.getMealType().equalsIgnoreCase(slot))
                    .mapToInt(MealLog::getCalories)
                    .sum());
        }

        List<MealLog> weekLogs = mealLogRepository.findByUserIdAndLoggedDateBetweenOrderByLoggedDateAsc(
                userId, target.minusDays(6), target
        );
        Map<String, Integer> weeklyCalories = new LinkedHashMap<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate day = target.minusDays(i);
            int dayTotal = weekLogs.stream()
                    .filter(m -> day.equals(m.getLoggedDate()))
                    .mapToInt(MealLog::getCalories)
                    .sum();
            weeklyCalories.put(day.toString(), dayTotal);
        }

        return ResponseEntity.ok(Map.of(
                "date", target.toString(),
                "targetCalories", targetCalories,
                "totalCalories", totalCal,
                "remainingCalories", Math.max(0, targetCalories - totalCal),
                "macros", Map.of(
                        "proteinG", totalProtein,
                        "carbsG", totalCarbs,
                        "fatG", totalFat,
                        "fiberG", totalFiber
                ),
                "byMealType", byMealType,
                "weeklyCalories", weeklyCalories,
                "mealCount", meals.size(),
                "disclaimer", "Calorie and nutrient values are estimates intended for general dietary awareness."
        ));
    }

    private static double round1(double v) {
        return Math.round(v * 10.0) / 10.0;
    }
}
