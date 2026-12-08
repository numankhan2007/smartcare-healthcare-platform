package com.smartcare.gateway.controller;

import com.smartcare.gateway.config.GatewayConfig.RouteProperties;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import java.io.IOException;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Central API Gateway controller routing requests across SmartCare microservices
 * and reporting aggregated downstream service health.
 */
@RestController
public class GatewayProxyController {

    private final RouteProperties routes;
    private final RestClient restClient;

    public GatewayProxyController(RouteProperties routes, RestClient restClient) {
        this.routes = routes;
        this.restClient = restClient;
    }

    @GetMapping("/api/v1/gateway/status")
    public ResponseEntity<Map<String, Object>> gatewayStatus() {
        Map<String, String> services = new LinkedHashMap<>();
        services.put("user-service", probe(routes.getUserService() + "/actuator/health"));
        services.put("patient-service", probe(routes.getPatientService() + "/actuator/health"));
        services.put("hospital-service", probe(routes.getHospitalService() + "/actuator/health"));
        services.put("caretaker-service", probe(routes.getCaretakerService() + "/actuator/health"));
        services.put("health-service", probe(routes.getHealthService() + "/actuator/health"));
        services.put("ai-service", probe(routes.getAiService() + "/health"));

        return ResponseEntity.ok(Map.of(
                "gateway", "UP",
                "services", services
        ));
    }

    @RequestMapping({
            "/api/v1/auth/**",
            "/api/v1/users/**",
            "/api/v1/patients/**",
            "/api/v1/hospitals/**",
            "/api/v1/doctors/**",
            "/api/v1/caretakers/**",
            "/api/v1/sos/**",
            "/api/v1/diet/**",
            "/api/v1/ai/**"
    })
    public ResponseEntity<byte[]> proxy(HttpServletRequest request) throws IOException {
        String path = request.getRequestURI();
        String baseTarget = resolveTargetBase(path);
        if (baseTarget == null) {
            return ResponseEntity.notFound().build();
        }

        String query = request.getQueryString();
        String targetUrl = baseTarget + path + (query != null && !query.isBlank() ? "?" + query : "");
        byte[] body = request.getInputStream().readAllBytes();

        HttpMethod method = HttpMethod.valueOf(request.getMethod());
        RestClient.RequestBodySpec spec = restClient.method(method).uri(URI.create(targetUrl));

        String auth = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (auth != null && !auth.isBlank()) {
            spec.header(HttpHeaders.AUTHORIZATION, auth);
        }
        // This gateway is the trust boundary: do not propagate a client-supplied
        // X-Forwarded-For value as if it had been added by a trusted proxy.
        String clientIp = request.getRemoteAddr();
        if (clientIp != null && !clientIp.isBlank()) {
            spec.header("X-Forwarded-For", clientIp);
        }
        String contentType = request.getContentType();
        if (contentType != null && !contentType.isBlank()) {
            spec.header(HttpHeaders.CONTENT_TYPE, contentType);
        }
        if (body.length > 0 && (method == HttpMethod.POST || method == HttpMethod.PUT || method == HttpMethod.PATCH)) {
            spec.body(body);
        }

        try {
            return spec.exchange((req, res) -> {
                byte[] resBytes = res.getBody().readAllBytes();
                HttpHeaders responseHeaders = new HttpHeaders();
                if (res.getHeaders().getContentType() != null) {
                    responseHeaders.setContentType(res.getHeaders().getContentType());
                }
                return ResponseEntity.status(res.getStatusCode()).headers(responseHeaders).body(resBytes);
            });
        } catch (RestClientResponseException ex) {
            HttpHeaders errHeaders = new HttpHeaders();
            errHeaders.setContentType(MediaType.APPLICATION_JSON);
            return ResponseEntity.status(ex.getStatusCode()).headers(errHeaders).body(ex.getResponseBodyAsByteArray());
        } catch (Exception ex) {
            String json = "{\"status\":502,\"error\":\"Bad Gateway\",\"message\":\"Downstream service unavailable: "
                    + path + "\"}";
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(json.getBytes());
        }
    }

    public String resolveTargetBase(String path) {
        if (path.startsWith("/api/v1/auth") || path.startsWith("/api/v1/users")) {
            return routes.getUserService();
        }
        if (path.startsWith("/api/v1/patients")) {
            return routes.getPatientService();
        }
        if (path.startsWith("/api/v1/hospitals") || path.startsWith("/api/v1/doctors")) {
            return routes.getHospitalService();
        }
        if (path.startsWith("/api/v1/caretakers") || path.startsWith("/api/v1/sos")) {
            return routes.getCaretakerService();
        }
        if (path.startsWith("/api/v1/diet")) {
            return routes.getHealthService();
        }
        if (path.startsWith("/api/v1/ai")) {
            return routes.getAiService();
        }
        return null;
    }

    private String probe(String healthUrl) {
        try {
            return restClient.get().uri(healthUrl)
                    .exchange((req, res) -> res.getStatusCode().is2xxSuccessful() ? "UP" : "DOWN");
        } catch (Exception ex) {
            return "DOWN";
        }
    }
}
