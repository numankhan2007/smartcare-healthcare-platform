package com.smartcare.user.exception;

/**
 * Thrown when OTP issuance exceeds cooldown limits.
 */
public class RateLimitExceededException extends RuntimeException {

    public RateLimitExceededException(String message) {
        super(message);
    }
}
