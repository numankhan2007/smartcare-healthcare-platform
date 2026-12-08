package com.smartcare.caretaker.repository;

import com.smartcare.caretaker.entity.Caregiver;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CaregiverRepository extends JpaRepository<Caregiver, Long> {
    List<Caregiver> findByPatientUserIdOrderByPrimaryContactDescCreatedAtAsc(Long patientUserId);
}
