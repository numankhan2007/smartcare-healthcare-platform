package com.smartcare.caretaker.controller;

import com.smartcare.caretaker.dto.CaregiverRequest;
import com.smartcare.caretaker.dto.SosTriggerRequest;
import com.smartcare.caretaker.entity.Caregiver;
import com.smartcare.caretaker.entity.SosAlert;
import com.smartcare.caretaker.repository.CaregiverRepository;
import com.smartcare.caretaker.repository.SosAlertRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class CaretakerController {

    private static final String SOS_DISCLAIMER =
            "SmartCare recorded this SOS request but did not contact your caregiver. "
                    + "It does not contact official emergency services; call the appropriate emergency number directly.";

    private final CaregiverRepository caregiverRepository;
    private final SosAlertRepository sosAlertRepository;

    public CaretakerController(CaregiverRepository caregiverRepository, SosAlertRepository sosAlertRepository) {
        this.caregiverRepository = caregiverRepository;
        this.sosAlertRepository = sosAlertRepository;
    }

    @GetMapping("/caretakers")
    public ResponseEntity<List<Caregiver>> listCaregivers(Authentication auth) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        return ResponseEntity.ok(caregiverRepository.findByPatientUserIdOrderByPrimaryContactDescCreatedAtAsc(userId));
    }

    @PostMapping("/caretakers")
    @Transactional
    public ResponseEntity<Caregiver> addCaregiver(
            Authentication auth,
            @Valid @RequestBody CaregiverRequest req
    ) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        if (req.primaryContact()) {
            List<Caregiver> existing = caregiverRepository.findByPatientUserIdOrderByPrimaryContactDescCreatedAtAsc(userId);
            existing.forEach(c -> c.setPrimaryContact(false));
            caregiverRepository.saveAll(existing);
        }

        Caregiver caregiver = new Caregiver();
        caregiver.setPatientUserId(userId);
        caregiver.setFullName(req.fullName().trim());
        caregiver.setAge(req.age());
        caregiver.setRelationship(req.relationship().trim());
        caregiver.setPhoneNumber(req.phoneNumber().trim());
        caregiver.setEmail(req.email() != null && !req.email().isBlank() ? req.email().trim().toLowerCase() : null);
        caregiver.setConsentAcknowledged(req.consentAcknowledged());
        caregiver.setSafeguardingNotes(req.safeguardingNotes());
        caregiver.setPrimaryContact(req.primaryContact());

        return ResponseEntity.status(HttpStatus.CREATED).body(caregiverRepository.save(caregiver));
    }

    @DeleteMapping("/caretakers/{id}")
    @Transactional
    public ResponseEntity<Void> deleteCaregiver(Authentication auth, @PathVariable Long id) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        return caregiverRepository.findById(id)
                .map(c -> {
                    if (!c.getPatientUserId().equals(userId)) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).<Void>build();
                    }
                    caregiverRepository.delete(c);
                    return ResponseEntity.noContent().<Void>build();
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/sos")
    public ResponseEntity<List<SosAlert>> listSosAlerts(Authentication auth) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        return ResponseEntity.ok(sosAlertRepository.findByPatientUserIdOrderByTriggeredAtDesc(userId));
    }

    @PostMapping("/sos/trigger")
    @Transactional
    public ResponseEntity<Map<String, Object>> triggerSos(
            Authentication auth,
            @Valid @RequestBody(required = false) SosTriggerRequest req
    ) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        List<Caregiver> caregivers = caregiverRepository.findByPatientUserIdOrderByPrimaryContactDescCreatedAtAsc(userId);

        Caregiver target = null;
        if (req != null && req.caregiverId() != null) {
            target = caregivers.stream()
                    .filter(c -> c.getId().equals(req.caregiverId()))
                    .findFirst()
                    .orElse(null);
        } else if (!caregivers.isEmpty()) {
            target = caregivers.get(0);
        }

        SosAlert alert = new SosAlert();
        alert.setPatientUserId(userId);
        alert.setCaregiverId(target != null ? target.getId() : null);
        alert.setCaregiverName(target != null ? target.getFullName() : "No caregiver linked yet");
        String customMsg = (req != null && req.message() != null && !req.message().isBlank())
                ? req.message().trim()
                : "Urgent assistance requested by patient via SmartCare SOS.";
        alert.setMessage(customMsg);
        if (req != null) {
            alert.setLocationLabel(req.locationLabel());
            alert.setLatitude(req.latitude());
            alert.setLongitude(req.longitude());
        }
        alert.setStatus("ACTIVE");
        SosAlert saved = sosAlertRepository.save(alert);

        return ResponseEntity.status(HttpStatus.CREATED).body(Map.of(
                "alert", saved,
                "notifiedCount", 0,
                "deliveryStatus", "NOT_SENT",
                "disclaimer", SOS_DISCLAIMER
        ));
    }

    @PatchMapping("/sos/{id}/status")
    @Transactional
    public ResponseEntity<SosAlert> updateSosStatus(
            Authentication auth,
            @PathVariable Long id,
            @RequestParam String status
    ) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        String normalized = status.trim().toUpperCase();
        if (!normalized.equals("ACKNOWLEDGED") && !normalized.equals("RESOLVED")) {
            return ResponseEntity.badRequest().build();
        }
        return sosAlertRepository.findById(id)
                .map(alert -> {
                    if (!alert.getPatientUserId().equals(userId)) {
                        return ResponseEntity.status(HttpStatus.FORBIDDEN).<SosAlert>build();
                    }
                    boolean allowedTransition = "ACTIVE".equals(alert.getStatus())
                            && (normalized.equals("ACKNOWLEDGED") || normalized.equals("RESOLVED"))
                            || "ACKNOWLEDGED".equals(alert.getStatus()) && normalized.equals("RESOLVED");
                    if (!allowedTransition) {
                        return ResponseEntity.status(HttpStatus.CONFLICT).<SosAlert>build();
                    }
                    alert.setStatus(normalized);
                    if (normalized.equals("RESOLVED")) {
                        alert.setResolvedAt(Instant.now());
                    }
                    return ResponseEntity.ok(sosAlertRepository.save(alert));
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidation(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        for (FieldError err : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(err.getField(), err.getDefaultMessage());
        }
        return ResponseEntity.badRequest().body(Map.of(
                "status", 400,
                "error", "Bad Request",
                "message", "Validation failed for caregiver details.",
                "fieldErrors", fieldErrors
        ));
    }
}
