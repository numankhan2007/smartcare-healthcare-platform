package com.smartcare.hospital.controller;

import com.smartcare.hospital.dto.DoctorResult;
import com.smartcare.hospital.dto.HospitalResult;
import com.smartcare.hospital.entity.Hospital;
import com.smartcare.hospital.repository.HospitalRepository;
import com.smartcare.hospital.service.HospitalDiscoveryService;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class HospitalController {

    private final HospitalDiscoveryService discoveryService;
    private final HospitalRepository hospitalRepository;

    public HospitalController(HospitalDiscoveryService discoveryService, HospitalRepository hospitalRepository) {
        this.discoveryService = discoveryService;
        this.hospitalRepository = hospitalRepository;
    }

    @GetMapping("/hospitals")
    public ResponseEntity<List<HospitalResult>> getHospitals(
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(required = false) Double radiusKm,
            @RequestParam(required = false) Double minRating,
            @RequestParam(required = false) String specialty,
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Boolean emergencyOnly
    ) {
        return ResponseEntity.ok(
                discoveryService.searchHospitals(lat, lng, radiusKm, minRating, specialty, q, emergencyOnly)
        );
    }

    @GetMapping("/hospitals/{id}")
    public ResponseEntity<HospitalResult> getHospitalById(@PathVariable Long id) {
        return hospitalRepository.findById(id)
                .map(h -> ResponseEntity.ok(HospitalResult.from(h, null)))
                .orElse(ResponseEntity.notFound().build());
    }

    @GetMapping("/doctors")
    public ResponseEntity<List<DoctorResult>> getDoctors(
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(required = false) Double radiusKm,
            @RequestParam(required = false) Double minRating,
            @RequestParam(required = false) String specialty,
            @RequestParam(required = false) String q
    ) {
        return ResponseEntity.ok(
                discoveryService.searchDoctors(lat, lng, radiusKm, minRating, specialty, q)
        );
    }

    @GetMapping("/doctors/specializations")
    public ResponseEntity<List<String>> getSpecializations() {
        return ResponseEntity.ok(discoveryService.listSpecializations());
    }
}
