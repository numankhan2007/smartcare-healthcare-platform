package com.smartcare.gateway.config;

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
    public RestClient gatewayRestClient() {
        HttpClient httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(3))
                .build();
        JdkClientHttpRequestFactory factory = new JdkClientHttpRequestFactory(httpClient);
        factory.setReadTimeout(Duration.ofSeconds(20));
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
        public void setUserService(String userService) { this.userService = userService; }
        public String getPatientService() { return patientService; }
        public void setPatientService(String patientService) { this.patientService = patientService; }
        public String getHospitalService() { return hospitalService; }
        public void setHospitalService(String hospitalService) { this.hospitalService = hospitalService; }
        public String getCaretakerService() { return caretakerService; }
        public void setCaretakerService(String caretakerService) { this.caretakerService = caretakerService; }
        public String getHealthService() { return healthService; }
        public void setHealthService(String healthService) { this.healthService = healthService; }
        public String getAiService() { return aiService; }
        public void setAiService(String aiService) { this.aiService = aiService; }
    }
}
