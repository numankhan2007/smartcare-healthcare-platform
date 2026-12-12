package com.smartcare.gateway.controller;

import com.smartcare.gateway.config.GatewayConfig.RouteProperties;
import jakarta.annotation.PreDestroy;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * Central API Gateway controller routing requests across SmartCare microservices
 * and reporting aggregated downstream service health.
 */
@RestController
public class GatewayProxyController {

    private static final int MAX_CONFIGURED_BYTES = 64 * 1024 * 1024;
    private static final String REQUEST_ID_HEADER = "X-Request-ID";

    private final RouteProperties routes;
    private final RestClient restClient;
    private final HttpClient streamingClient;
    private final ExecutorService sseExecutor;
    private final int maxRequestBytes;
    private final int maxResponseBytes;

    public GatewayProxyController(
            RouteProperties routes,
            RestClient restClient,
            @Value("${smartcare.gateway.max-request-bytes:10485760}") int maxRequestBytes,
            @Value("${smartcare.gateway.max-response-bytes:16777216}") int maxResponseBytes
    ) {
        if (maxRequestBytes < 1 || maxRequestBytes > MAX_CONFIGURED_BYTES) {
            throw new IllegalArgumentException("Gateway request body limit must be between 1 byte and 64 MiB.");
        }
        if (maxResponseBytes < 1 || maxResponseBytes > MAX_CONFIGURED_BYTES) {
            throw new IllegalArgumentException("Gateway response body limit must be between 1 byte and 64 MiB.");
        }
        this.routes = routes;
        this.restClient = restClient;
        this.streamingClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(Duration.ofSeconds(5))
                .build();
        this.sseExecutor = Executors.newCachedThreadPool(runnable -> {
            Thread t = new Thread(runnable, "gateway-sse-pump");
            t.setDaemon(true);
            return t;
        });
        this.maxRequestBytes = maxRequestBytes;
        this.maxResponseBytes = maxResponseBytes;
    }

    @PreDestroy
    public void shutdownSseExecutor() {
        sseExecutor.shutdownNow();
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

    @GetMapping("/api/v1/ai/portal/stream")
    public SseEmitter proxyPortalStream(HttpServletRequest request, HttpServletResponse response) throws IOException {
        String targetUrl = routes.getAiService() + "/api/v1/ai/portal/stream";
        HttpRequest.Builder reqBuilder = HttpRequest.newBuilder(URI.create(targetUrl))
                .GET();

        String auth = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (auth != null && !auth.isBlank()) {
            reqBuilder.header(HttpHeaders.AUTHORIZATION, auth);
        }
        String clientIp = request.getRemoteAddr();
        if (clientIp != null && !clientIp.isBlank()) {
            reqBuilder.header("X-Forwarded-For", clientIp);
        }

        final HttpResponse<InputStream> upstream;
        try {
            upstream = streamingClient.send(
                    reqBuilder.build(),
                    HttpResponse.BodyHandlers.ofInputStream()
            );
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            writeGatewayError(response, HttpStatus.BAD_GATEWAY.value(), "{\"status\":502,\"error\":\"Bad Gateway\",\"message\":\"Realtime stream interrupted.\"}");
            return null;
        } catch (IOException ex) {
            writeGatewayError(response, HttpStatus.BAD_GATEWAY.value(), "{\"status\":502,\"error\":\"Bad Gateway\",\"message\":\"Downstream AI realtime stream unavailable.\"}");
            return null;
        }

        int statusCode = upstream.statusCode();
        if (statusCode != 200) {
            byte[] errBytes;
            try (InputStream errStream = upstream.body()) {
                errBytes = errStream.readNBytes(65536);
            }
            String contentType = upstream.headers().firstValue(HttpHeaders.CONTENT_TYPE).orElse(MediaType.APPLICATION_JSON_VALUE);
            response.setStatus(statusCode);
            response.setContentType(contentType);
            if (errBytes.length > 0) {
                response.getOutputStream().write(errBytes);
            }
            response.flushBuffer();
            return null;
        }

        response.setHeader(HttpHeaders.CACHE_CONTROL, "no-cache");
        response.setHeader("X-Accel-Buffering", "no");

        InputStream upstreamStream = upstream.body();
        SseEmitter emitter = new SseEmitter(0L);
        emitter.onCompletion(() -> closeQuietly(upstreamStream));
        emitter.onTimeout(() -> {
            closeQuietly(upstreamStream);
            emitter.complete();
        });
        emitter.onError(err -> closeQuietly(upstreamStream));

        sseExecutor.execute(() -> {
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(upstreamStream, StandardCharsets.UTF_8))) {
                String eventName = null;
                StringBuilder dataBuf = new StringBuilder();
                String line;
                while ((line = reader.readLine()) != null) {
                    if (line.isEmpty()) {
                        if (dataBuf.length() > 0) {
                            SseEmitter.SseEventBuilder ev = SseEmitter.event();
                            if (eventName != null && !eventName.isBlank()) {
                                ev.name(eventName);
                            }
                            ev.data(dataBuf.toString(), MediaType.TEXT_PLAIN);
                            emitter.send(ev);
                            eventName = null;
                            dataBuf.setLength(0);
                        }
                        continue;
                    }
                    if (line.startsWith(":")) {
                        emitter.send(SseEmitter.event().comment(line.substring(1).trim()));
                    } else if (line.startsWith("event:")) {
                        eventName = line.substring(6).trim();
                    } else if (line.startsWith("data:")) {
                        if (dataBuf.length() > 0) {
                            dataBuf.append('\n');
                        }
                        String val = line.substring(5);
                        dataBuf.append(val.startsWith(" ") ? val.substring(1) : val);
                    }
                }
                emitter.complete();
            } catch (IOException | IllegalStateException ex) {
                closeQuietly(upstreamStream);
                try {
                    emitter.completeWithError(ex);
                } catch (IllegalStateException ignored) {
                    // Emitter already completed on client disconnect
                }
            } finally {
                closeQuietly(upstreamStream);
            }
        });
        return emitter;
    }

    private static void writeGatewayError(HttpServletResponse response, int status, String json) throws IOException {
        response.setStatus(status);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.getOutputStream().write(json.getBytes(StandardCharsets.UTF_8));
        response.flushBuffer();
    }

    private static void closeQuietly(InputStream stream) {
        if (stream == null) {
            return;
        }
        try {
            stream.close();
        } catch (IOException ignored) {
            // Best-effort close on disconnect
        }
    }

    @RequestMapping({
            "/api/v1/auth/**",
            "/api/v1/users/**",
            "/api/v1/admin/**",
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
        if (hasUnsafePathTraversal(path)) {
            return ResponseEntity.badRequest().build();
        }
        String baseTarget = resolveTargetBase(path);
        if (baseTarget == null) {
            return ResponseEntity.notFound().build();
        }

        String query = request.getQueryString();
        String targetUrl = baseTarget + path + (query != null && !query.isBlank() ? "?" + query : "");
        if (request.getContentLengthLong() > maxRequestBytes) {
            return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).build();
        }
        byte[] body = request.getInputStream().readNBytes(maxRequestBytes + 1);
        if (body.length > maxRequestBytes) {
            return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE).build();
        }

        HttpMethod method = HttpMethod.valueOf(request.getMethod());
        RestClient.RequestBodySpec spec = restClient.method(method).uri(URI.create(targetUrl));

        String auth = request.getHeader(HttpHeaders.AUTHORIZATION);
        if (auth != null && !auth.isBlank()) {
            spec.header(HttpHeaders.AUTHORIZATION, auth);
        }
        String requestId = request.getHeader(REQUEST_ID_HEADER);
        if (requestId != null && !requestId.isBlank() && requestId.length() <= 128) {
            spec.header(REQUEST_ID_HEADER, requestId.trim());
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
                byte[] resBytes = res.getBody().readNBytes(maxResponseBytes + 1);
                if (resBytes.length > maxResponseBytes) {
                    return ResponseEntity.status(HttpStatus.BAD_GATEWAY).build();
                }
                HttpHeaders responseHeaders = new HttpHeaders();
                if (res.getHeaders().getContentType() != null) {
                    responseHeaders.setContentType(res.getHeaders().getContentType());
                }
                String downstreamReqId = res.getHeaders().getFirst(REQUEST_ID_HEADER);
                if (downstreamReqId != null && !downstreamReqId.isBlank()) {
                    responseHeaders.set(REQUEST_ID_HEADER, downstreamReqId);
                }
                return ResponseEntity.status(res.getStatusCode()).headers(responseHeaders).body(resBytes);
            });
        } catch (RestClientResponseException ex) {
            HttpHeaders errHeaders = new HttpHeaders();
            errHeaders.setContentType(MediaType.APPLICATION_JSON);
            String errReqId = ex.getResponseHeaders() != null
                    ? ex.getResponseHeaders().getFirst(REQUEST_ID_HEADER)
                    : null;
            if (errReqId != null && !errReqId.isBlank()) {
                errHeaders.set(REQUEST_ID_HEADER, errReqId);
            }
            return ResponseEntity.status(ex.getStatusCode()).headers(errHeaders).body(ex.getResponseBodyAsByteArray());
        } catch (Exception ex) {
            String json = "{\"status\":502,\"error\":\"Bad Gateway\",\"message\":\"Downstream service unavailable.\"}";
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(json.getBytes());
        }
    }

    public String resolveTargetBase(String path) {
        if (hasUnsafePathTraversal(path)) {
            return null;
        }
        if (matchesSegmentPrefix(path, "/api/v1/auth")
                || matchesSegmentPrefix(path, "/api/v1/users")
                || matchesSegmentPrefix(path, "/api/v1/admin")) {
            return routes.getUserService();
        }
        if (matchesSegmentPrefix(path, "/api/v1/patients")) {
            return routes.getPatientService();
        }
        if (matchesSegmentPrefix(path, "/api/v1/hospitals")
                || matchesSegmentPrefix(path, "/api/v1/doctors")) {
            return routes.getHospitalService();
        }
        if (matchesSegmentPrefix(path, "/api/v1/caretakers")
                || matchesSegmentPrefix(path, "/api/v1/sos")) {
            return routes.getCaretakerService();
        }
        if (matchesSegmentPrefix(path, "/api/v1/diet")) {
            return routes.getHealthService();
        }
        if (matchesSegmentPrefix(path, "/api/v1/ai")) {
            return routes.getAiService();
        }
        return null;
    }

    private static boolean hasUnsafePathTraversal(String path) {
        if (path == null || path.isBlank()) {
            return true;
        }
        String lower = path.toLowerCase();
        return path.contains("..") || path.contains("\\") || lower.contains("%2e%2e") || lower.contains("%5c");
    }

    private static boolean matchesSegmentPrefix(String path, String prefix) {
        return path.equals(prefix) || path.startsWith(prefix + "/");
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
