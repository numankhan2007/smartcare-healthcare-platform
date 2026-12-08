package com.smartcare.health.repository;

import com.smartcare.health.entity.MealLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;

public interface MealLogRepository extends JpaRepository<MealLog, Long> {
    List<MealLog> findByUserIdAndLoggedDateOrderByCreatedAtAsc(Long userId, LocalDate loggedDate);
    List<MealLog> findByUserIdAndLoggedDateBetweenOrderByLoggedDateAsc(Long userId, LocalDate start, LocalDate end);
}
