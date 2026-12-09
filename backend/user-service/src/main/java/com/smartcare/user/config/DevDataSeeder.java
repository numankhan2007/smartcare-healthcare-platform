package com.smartcare.user.config;

import com.smartcare.user.entity.Role;
import com.smartcare.user.entity.User;
import com.smartcare.user.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;

/**
 * Optional development-only account initializer (disabled by default via smartcare.seed.enabled=false).
 * Requires an explicit password via smartcare.seed.initial-password; no hardcoded credentials exist.
 */
@Configuration
@Profile("dev & !prod")
@ConditionalOnProperty(name = "smartcare.seed.enabled", havingValue = "true")
public class DevDataSeeder {

    @Bean
    public CommandLineRunner seedUsers(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            @Value("${smartcare.seed.initial-password:}") String initialPassword
    ) {
        return args -> {
            if (initialPassword == null || initialPassword.isBlank()) {
                return;
            }
            seedIfMissing(userRepository, passwordEncoder,
                    "Arun Kumar", "arun@smartcare.health", "+91-9876543210", initialPassword, Role.PATIENT);
            seedIfMissing(userRepository, passwordEncoder,
                    "Dr. Kavya Nair", "dr.kavya@smartcare.health", "+91-9876501122", initialPassword, Role.DOCTOR);
            seedIfMissing(userRepository, passwordEncoder,
                    "Meera Sundaram", "meera.caregiver@smartcare.health", "+91-9876502233", initialPassword, Role.CAREGIVER);
            seedIfMissing(userRepository, passwordEncoder,
                    "SmartCare Admin", "admin@smartcare.health", "+91-9876509900", initialPassword, Role.ADMIN);
        };
    }

    private void seedIfMissing(
            UserRepository userRepository,
            PasswordEncoder passwordEncoder,
            String fullName,
            String email,
            String phone,
            String rawPassword,
            Role role
    ) {
        if (userRepository.existsByEmail(email)) {
            return;
        }
        User user = new User(fullName, email, phone, passwordEncoder.encode(rawPassword));
        user.setRole(role);
        userRepository.save(user);
    }
}
