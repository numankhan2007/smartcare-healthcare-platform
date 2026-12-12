package com.smartcare.user.repository;

import com.smartcare.user.entity.EmailOtp;
import com.smartcare.user.entity.OtpPurpose;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface EmailOtpRepository extends JpaRepository<EmailOtp, Long> {

    Optional<EmailOtp> findFirstByEmailAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
            String email,
            OtpPurpose purpose
    );
}
