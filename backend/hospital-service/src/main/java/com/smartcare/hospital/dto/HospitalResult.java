package com.smartcare.hospital.dto;

import com.smartcare.hospital.entity.Hospital;

import java.util.Arrays;
import java.util.List;

public record HospitalResult(
        Long id,
        String name,
        String address,
        String city,
        double latitude,
        double longitude,
        double rating,
        boolean emergencyAvailable,
        String phone,
        List<String> specialties,
        Double distanceKm
) {
    public static HospitalResult from(Hospital h, Double distanceKm) {
        List<String> specs = Arrays.stream(h.getSpecialties().split(","))
                .map(String::trim)
                .filter(s -> !s.isEmpty())
                .toList();
        return new HospitalResult(
                h.getId(), h.getName(), h.getAddress(), h.getCity(),
                h.getLatitude(), h.getLongitude(), h.getRating(),
                h.isEmergencyAvailable(), h.getPhone(), specs, distanceKm
        );
    }
}
