package com.smartcare.gateway.config;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.web.client.RestClient;

import java.net.http.HttpClient;
import java.time.Duration;

@Configuration
public class GatewayConfig {

    @Bean
    @ConfigurationProperties(prefix = "smartcare.routes")
    public RouteProperties routeProperties() {
        return new RouteProperties();
    }

    @Bean
    public RestClient gatewayRestClient(
            @Value("${GATEWAY_CONNECT_TIMEOUT_SECONDS:10}") long connectTimeoutSeconds,
            @Value("${GATEWAY_READ_TIMEOUT_SECONDS:60}") long readTimeoutSeconds
    ) {
        HttpClient httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(Math.max(1, connectTimeoutSeconds)))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofSeconds(Math.max(5, readTimeoutSeconds)));
        return RestClient.builder().requestFactory(factory).build();
    }

    public static class RouteProperties {
        private String userService = "http://localhost:8081";
        private String patientService = "http://localhost:8082";
        private String hospitalService = "http://localhost:8083";
        private String caretakerService = "http://localhost:8084";
        private String healthService = "http://localhost:8085";
        private String aiService = "http://localhost:8000";

        public String getUserService() { return userService; }
        public void setUserService(String userService) { this.userService = normalizeServiceUrl(userService, "http://localhost:8081"); }
        public String getPatientService() { return patientService; }
        public void setPatientService(String patientService) { this.patientService = normalizeServiceUrl(patientService, "http://localhost:8082"); }
        public String getHospitalService() { return hospitalService; }
        public void setHospitalService(String hospitalService) { this.hospitalService = normalizeServiceUrl(hospitalService, "http://localhost:8083"); }
        public String getCaretakerService() { return caretakerService; }
        public void setCaretakerService(String caretakerService) { this.caretakerService = normalizeServiceUrl(caretakerService, "http://localhost:8084"); }
        public String getHealthService() { return healthService; }
        public void setHealthService(String healthService) { this.healthService = normalizeServiceUrl(healthService, "http://localhost:8085"); }
        public String getAiService() { return aiService; }
        public void setAiService(String aiService) { this.aiService = normalizeServiceUrl(aiService, "http://localhost:8000"); }

        /**
         * Normalizes downstream base URLs from Render `fromService` (`hostport` or bare `host`)
         * as well as standard `http://`/`https://` URIs.
         */
        static String normalizeServiceUrl(String raw, String fallback) {
            if (raw == null || raw.isBlank()) {
                return fallback;
            }
            String trimmed = raw.trim().replaceAll("/+$", "");
            if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
                return trimmed;
            }
            if (trimmed.contains(":") || trimmed.endsWith(".internal") || "localhost".equalsIgnoreCase(trimmed)) {
                return "http://" + trimmed;
            }
            return "https://" + trimmed;
        }
    }
}
