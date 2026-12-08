package com.smartcare.caretaker.repository;

import com.smartcare.caretaker.entity.SosAlert;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SosAlertRepository extends JpaRepository<SosAlert, Long> {
    List<SosAlert> findByPatientUserIdOrderByTriggeredAtDesc(Long patientUserId);
}
