package com.smartcare.hospital.config;

import com.smartcare.hospital.entity.Doctor;
import com.smartcare.hospital.entity.Hospital;
import com.smartcare.hospital.repository.DoctorRepository;
import com.smartcare.hospital.repository.HospitalRepository;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * Seeds hospitals and doctors across major medical specialties when empty.
 */
@Configuration
@ConditionalOnProperty(name = "smartcare.seed.enabled", havingValue = "true", matchIfMissing = true)
public class HospitalDataSeeder {

    @Bean
    public CommandLineRunner seedHospitalsAndDoctors(
            HospitalRepository hospitalRepository,
            DoctorRepository doctorRepository
    ) {
        return args -> {
            if (hospitalRepository.count() > 0) {
                return;
            }

            Hospital apollo = hospitalRepository.save(new Hospital(
                    "ClearView Multispecialty Hospital",
                    "142 Residency Road, Ashok Nagar",
                    "Bengaluru",
                    12.9716, 77.5946, 4.8, true, "+91-80-2221-4400",
                    "Neurologist, Cardiologist, General Physician, Ophthalmologist, Endocrinologist"
            ));
            Hospital aurora = hospitalRepository.save(new Hospital(
                    "Aurora Care & Trauma Center",
                    "48 Greams Lane, Thousand Lights",
                    "Chennai",
                    13.0604, 80.2512, 4.7, true, "+91-44-2829-3300",
                    "Cardiologist, Orthopedist, Pulmonologist, Gastroenterologist, General Physician"
            ));
            Hospital serenity = hospitalRepository.save(new Hospital(
                    "Serenity Skin & ENT Institute",
                    "19 Indiranagar 100ft Road",
                    "Bengaluru",
                    12.9784, 77.6408, 4.6, false, "+91-80-4112-8900",
                    "Dermatologist, ENT Specialist, Ophthalmologist, Psychiatrist"
            ));
            Hospital lifeline = hospitalRepository.save(new Hospital(
                    "Lifeline Community Medical Center",
                    "88 Jubilee Hills Road No. 36",
                    "Hyderabad",
                    17.4326, 78.4071, 4.7, true, "+91-40-2355-7700",
                    "General Physician, Neurologist, Orthopedist, Gastroenterologist, Endocrinologist"
            ));

            doctorRepository.saveAll(List.of(
                    new Doctor(apollo, "Dr. Kavya Nair", "Neurologist", "MD, DM (Neurology)", 12, 4.9, 800, "Mon-Sat 09:30-16:30", true),
                    new Doctor(apollo, "Dr. Rohan Deshmukh", "Cardiologist", "MD, DM (Cardiology)", 15, 4.8, 950, "Mon-Sat 10:00-18:00", true),
                    new Doctor(apollo, "Dr. Ananya Rao", "Endocrinologist", "MD, DM (Endocrinology)", 9, 4.7, 700, "Mon-Fri 11:00-17:00", true),
                    new Doctor(apollo, "Dr. Vikram Iyer", "General Physician", "MBBS, MD (Internal Medicine)", 11, 4.8, 500, "Daily 08:30-20:00", true),
                    new Doctor(serenity, "Dr. Meenakshi Menon", "Dermatologist", "MD (Dermatology, Venereology)", 10, 4.8, 650, "Mon-Sat 10:00-17:30", true),
                    new Doctor(serenity, "Dr. Siddharth Kapoor", "ENT Specialist", "MS (Otorhinolaryngology)", 8, 4.6, 600, "Tue-Sun 10:30-18:00", true),
                    new Doctor(serenity, "Dr. Priya Kulkarni", "Ophthalmologist", "MS (Ophthalmology)", 11, 4.7, 600, "Mon-Sat 09:00-16:00", false),
                    new Doctor(serenity, "Dr. Devika Sen", "Psychiatrist", "MD (Psychiatry)", 13, 4.9, 850, "Mon-Fri 12:00-19:00", true),
                    new Doctor(aurora, "Dr. Arjun Subramanian", "Orthopedist", "MS (Orthopedics)", 14, 4.8, 750, "Mon-Sat 09:30-17:30", false),
                    new Doctor(aurora, "Dr. Fatima Begum", "Pulmonologist", "MD, DM (Pulmonary Medicine)", 12, 4.7, 750, "Mon-Sat 10:00-17:00", true),
                    new Doctor(lifeline, "Dr. Karthik Reddy", "Gastroenterologist", "MD, DM (Gastroenterology)", 11, 4.7, 800, "Mon-Sat 09:00-16:30", true),
                    new Doctor(lifeline, "Dr. Sneha Verma", "General Physician", "MBBS, DNB (Family Medicine)", 7, 4.6, 450, "Daily 09:00-19:00", true)
            ));
        };
    }
}
