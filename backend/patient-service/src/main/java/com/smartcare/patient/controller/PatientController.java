package com.smartcare.patient.controller;

import com.smartcare.patient.dto.PatientProfileRequest;
import com.smartcare.patient.dto.SymptomAssessmentRequest;
import com.smartcare.patient.entity.PatientProfile;
import com.smartcare.patient.entity.SymptomAssessment;
import com.smartcare.patient.repository.PatientProfileRepository;
import com.smartcare.patient.repository.SymptomAssessmentRepository;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/patients")
public class PatientController {

    private final PatientProfileRepository profileRepository;
    private final SymptomAssessmentRepository assessmentRepository;

    public PatientController(
            PatientProfileRepository profileRepository,
            SymptomAssessmentRepository assessmentRepository
    ) {
        this.profileRepository = profileRepository;
        this.assessmentRepository = assessmentRepository;
    }

    @GetMapping("/me/profile")
    @Transactional
    public ResponseEntity<PatientProfile> getMyProfile(Authentication auth) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        PatientProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> profileRepository.save(new PatientProfile(userId)));
        return ResponseEntity.ok(profile);
    }

    @PutMapping("/me/profile")
    @Transactional
    public ResponseEntity<PatientProfile> updateMyProfile(
            Authentication auth,
            @Valid @RequestBody PatientProfileRequest req
    ) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        PatientProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> new PatientProfile(userId));
        profile.setAge(req.age());
        profile.setGender(req.gender());
        profile.setBloodGroup(req.bloodGroup());
        profile.setHeightCm(req.heightCm());
        profile.setWeightKg(req.weightKg());
        profile.setAllergies(req.allergies());
        profile.setChronicConditions(req.chronicConditions());
        profile.setEmergencyNotes(req.emergencyNotes());
        if (req.preferredLanguage() != null && !req.preferredLanguage().isBlank()) {
            profile.setPreferredLanguage(req.preferredLanguage().trim());
        }
        return ResponseEntity.ok(profileRepository.save(profile));
    }

    @GetMapping("/{userId}/profile")
    @PreAuthorize("hasAnyRole('ADMIN', 'DOCTOR') or #userId.toString() == authentication.principal.toString()")
    public ResponseEntity<PatientProfile> getPatientProfileById(@PathVariable Long userId) {
        return profileRepository.findByUserId(userId)
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/me/assessments")
    public ResponseEntity<List<SymptomAssessment>> getMyAssessments(Authentication auth) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        return ResponseEntity.ok(assessmentRepository.findByUserIdOrderByCreatedAtDesc(userId));
    }

    @PostMapping("/me/assessments")
    public ResponseEntity<SymptomAssessment> recordAssessment(
            Authentication auth,
            @Valid @RequestBody SymptomAssessmentRequest req
    ) {
        Long userId = Long.parseLong(auth.getPrincipal().toString());
        SymptomAssessment entry = new SymptomAssessment();
        entry.setUserId(userId);
        entry.setSymptoms(req.symptoms().trim());
        entry.setAge(req.age());
        entry.setDuration(req.duration());
        entry.setSeverity(req.severity().trim());
        entry.setRecommendedSpecialist(req.recommendedSpecialist().trim());
        entry.setUrgency(req.urgency().trim());
        entry.setPossibleCategories(req.possibleCategories());
        entry.setGuidanceSummary(req.guidanceSummary());
        return ResponseEntity.status(HttpStatus.CREATED).body(assessmentRepository.save(entry));
    }
}
