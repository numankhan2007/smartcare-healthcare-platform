package com.smartcare.patient.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.Table;

import java.time.Instant;

/**
 * Persisted symptom assessment history record linked to a patient user.
 */
@Entity
@Table(name = "symptom_assessments")
public class SymptomAssessment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String symptoms;

    private Integer age;

    @Column(length = 100)
    private String duration;

    @Column(nullable = false, length = 32)
    private String severity;

    @Column(name = "recommended_specialist", nullable = false, length = 100)
    private String recommendedSpecialist;

    @Column(nullable = false, length = 32)
    private String urgency;

    @Column(name = "possible_categories", columnDefinition = "TEXT")
    private String possibleCategories;

    @Column(name = "guidance_summary", columnDefinition = "TEXT")
    private String guidanceSummary;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public String getSymptoms() { return symptoms; }
    public void setSymptoms(String symptoms) { this.symptoms = symptoms; }
    public Integer getAge() { return age; }
    public void setAge(Integer age) { this.age = age; }
    public String getDuration() { return duration; }
    public void setDuration(String duration) { this.duration = duration; }
    public String getSeverity() { return severity; }
    public void setSeverity(String severity) { this.severity = severity; }
    public String getRecommendedSpecialist() { return recommendedSpecialist; }
    public void setRecommendedSpecialist(String recommendedSpecialist) { this.recommendedSpecialist = recommendedSpecialist; }
    public String getUrgency() { return urgency; }
    public void setUrgency(String urgency) { this.urgency = urgency; }
    public String getPossibleCategories() { return possibleCategories; }
    public void setPossibleCategories(String possibleCategories) { this.possibleCategories = possibleCategories; }
    public String getGuidanceSummary() { return guidanceSummary; }
    public void setGuidanceSummary(String guidanceSummary) { this.guidanceSummary = guidanceSummary; }
    public Instant getCreatedAt() { return createdAt; }
}
