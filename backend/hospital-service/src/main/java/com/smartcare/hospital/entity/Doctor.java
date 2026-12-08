package com.smartcare.hospital.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;

@Entity
@Table(name = "doctors")
public class Doctor {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "hospital_id", nullable = false)
    private Hospital hospital;

    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @Column(nullable = false, length = 100)
    private String specialization;

    @Column(nullable = false, length = 160)
    private String qualification;

    @Column(name = "experience_years", nullable = false)
    private int experienceYears;

    @Column(nullable = false)
    private double rating = 4.6;

    @Column(name = "consultation_fee", nullable = false)
    private int consultationFee = 500;

    @Column(name = "availability_hours", nullable = false, length = 120)
    private String availabilityHours;

    @Column(name = "teleconsult_available", nullable = false)
    private boolean teleconsultAvailable = true;

    public Doctor() {}

    public Doctor(Hospital hospital, String fullName, String specialization, String qualification,
                  int experienceYears, double rating, int consultationFee,
                  String availabilityHours, boolean teleconsultAvailable) {
        this.hospital = hospital;
        this.fullName = fullName;
        this.specialization = specialization;
        this.qualification = qualification;
        this.experienceYears = experienceYears;
        this.rating = rating;
        this.consultationFee = consultationFee;
        this.availabilityHours = availabilityHours;
        this.teleconsultAvailable = teleconsultAvailable;
    }

    public Long getId() { return id; }
    public Hospital getHospital() { return hospital; }
    public String getFullName() { return fullName; }
    public String getSpecialization() { return specialization; }
    public String getQualification() { return qualification; }
    public int getExperienceYears() { return experienceYears; }
    public double getRating() { return rating; }
    public int getConsultationFee() { return consultationFee; }
    public String getAvailabilityHours() { return availabilityHours; }
    public boolean isTeleconsultAvailable() { return teleconsultAvailable; }
}
