package com.smartcare.hospital.dto;

import com.smartcare.hospital.entity.Doctor;

public record DoctorResult(
        Long id,
        Long hospitalId,
        String hospitalName,
        String hospitalCity,
        String hospitalAddress,
        String fullName,
        String specialization,
        String qualification,
        int experienceYears,
        double rating,
        int consultationFee,
        String availabilityHours,
        boolean teleconsultAvailable,
        Double distanceKm
) {
    public static DoctorResult from(Doctor d, Double distanceKm) {
        return new DoctorResult(
                d.getId(),
                d.getHospital().getId(),
                d.getHospital().getName(),
                d.getHospital().getCity(),
                d.getHospital().getAddress(),
                d.getFullName(),
                d.getSpecialization(),
                d.getQualification(),
                d.getExperienceYears(),
                d.getRating(),
                d.getConsultationFee(),
                d.getAvailabilityHours(),
                d.isTeleconsultAvailable(),
                distanceKm
        );
    }
}
