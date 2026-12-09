package com.smartcare.user.exception;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;
import org.slf4j.MDC;

import java.time.Instant;
import java.util.Map;

/**
 * Standard error response returned by {@link GlobalExceptionHandler}.
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record ErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String message,
        String path,
        Map<String, String> fieldErrors
) {
    public ErrorResponse(int status, String error, String message, String path) {
        this(Instant.now(), status, error, message, path, null);
    }

    public ErrorResponse(int status, String error, String message, String path, Map<String, String> fieldErrors) {
        this(Instant.now(), status, error, message, path, fieldErrors);
    }

    /** RFC 9457-compatible aliases retained alongside the existing fields during client migration. */
    @JsonProperty("type")
    public String type() {
        return "about:blank";
    }

    @JsonProperty("title")
    public String title() {
        return error;
    }

    @JsonProperty("detail")
    public String detail() {
        return message;
    }

    @JsonProperty("instance")
    public String instance() {
        return path;
    }

    @JsonProperty("requestId")
    public String requestId() {
        return MDC.get("requestId");
    }
}
