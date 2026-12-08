package com.smartcare.hospital.service;

import com.smartcare.hospital.dto.DoctorResult;
import com.smartcare.hospital.dto.HospitalResult;
import com.smartcare.hospital.entity.Doctor;
import com.smartcare.hospital.entity.Hospital;
import com.smartcare.hospital.repository.DoctorRepository;
import com.smartcare.hospital.repository.HospitalRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.Locale;

/**
 * Location-aware discovery service for nearby hospitals and medical specialists.
 */
@Service
public class HospitalDiscoveryService {

    private static final double EARTH_RADIUS_KM = 6371.0;

    private final HospitalRepository hospitalRepository;
    private final DoctorRepository doctorRepository;

    public HospitalDiscoveryService(HospitalRepository hospitalRepository, DoctorRepository doctorRepository) {
        this.hospitalRepository = hospitalRepository;
        this.doctorRepository = doctorRepository;
    }

    @Transactional(readOnly = true)
    public List<HospitalResult> searchHospitals(
            Double lat,
            Double lng,
            Double radiusKm,
            Double minRating,
            String specialty,
            String query,
            Boolean emergencyOnly
    ) {
        String specLower = normalize(specialty);
        String queryLower = normalize(query);

        return hospitalRepository.findAll().stream()
                .map(h -> HospitalResult.from(h, computeDistance(lat, lng, h.getLatitude(), h.getLongitude())))
                .filter(h -> minRating == null || h.rating() >= minRating)
                .filter(h -> !Boolean.TRUE.equals(emergencyOnly) || h.emergencyAvailable())
                .filter(h -> radiusKm == null || h.distanceKm() == null || h.distanceKm() <= radiusKm)
                .filter(h -> specLower == null || h.specialties().stream()
                        .anyMatch(s -> s.toLowerCase(Locale.ROOT).contains(specLower)))
                .filter(h -> queryLower == null
                        || h.name().toLowerCase(Locale.ROOT).contains(queryLower)
                        || h.city().toLowerCase(Locale.ROOT).contains(queryLower)
                        || h.address().toLowerCase(Locale.ROOT).contains(queryLower))
                .sorted(Comparator
                        .comparing((HospitalResult h) -> h.distanceKm() != null ? h.distanceKm() : Double.MAX_VALUE)
                        .thenComparing(HospitalResult::rating, Comparator.reverseOrder()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<DoctorResult> searchDoctors(
            Double lat,
            Double lng,
            Double radiusKm,
            Double minRating,
            String specialty,
            String query
    ) {
        String specLower = normalize(specialty);
        String queryLower = normalize(query);

        return doctorRepository.findAll().stream()
                .map(d -> DoctorResult.from(
                        d,
                        computeDistance(lat, lng, d.getHospital().getLatitude(), d.getHospital().getLongitude())
                ))
                .filter(d -> minRating == null || d.rating() >= minRating)
                .filter(d -> radiusKm == null || d.distanceKm() == null || d.distanceKm() <= radiusKm)
                .filter(d -> specLower == null || d.specialization().toLowerCase(Locale.ROOT).contains(specLower))
                .filter(d -> queryLower == null
                        || d.fullName().toLowerCase(Locale.ROOT).contains(queryLower)
                        || d.specialization().toLowerCase(Locale.ROOT).contains(queryLower)
                        || d.hospitalName().toLowerCase(Locale.ROOT).contains(queryLower)
                        || d.hospitalCity().toLowerCase(Locale.ROOT).contains(queryLower))
                .sorted(Comparator
                        .comparing((DoctorResult d) -> d.distanceKm() != null ? d.distanceKm() : Double.MAX_VALUE)
                        .thenComparing(DoctorResult::rating, Comparator.reverseOrder()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<String> listSpecializations() {
        return doctorRepository.findAll().stream()
                .map(Doctor::getSpecialization)
                .distinct()
                .sorted()
                .toList();
    }

    public static Double computeDistance(Double lat1, Double lng1, double lat2, double lng2) {
        if (lat1 == null || lng1 == null) {
            return null;
        }
        double dLat = Math.toRadians(lat2 - lat1);
        double dLon = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2) * Math.sin(dLat / 2)
                + Math.cos(Math.toRadians(lat1)) * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLon / 2) * Math.sin(dLon / 2);
        double c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return Math.round(EARTH_RADIUS_KM * c * 100.0) / 100.0;
    }

    private static String normalize(String input) {
        return (input != null && !input.isBlank()) ? input.trim().toLowerCase(Locale.ROOT) : null;
    }
}
