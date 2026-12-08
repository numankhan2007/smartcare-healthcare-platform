package com.smartcare.patient.repository;

import com.smartcare.patient.entity.SymptomAssessment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SymptomAssessmentRepository extends JpaRepository<SymptomAssessment, Long> {
    List<SymptomAssessment> findByUserIdOrderByCreatedAtDesc(Long userId);
}
