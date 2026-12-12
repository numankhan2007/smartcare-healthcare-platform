package com.smartcare.gateway;

import com.smartcare.gateway.config.GatewayConfig.RouteProperties;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.ActiveProfiles;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
class GatewaySseIntegrationTests {

    @LocalServerPort
    private int port;

    @Autowired
    private RouteProperties routes;

    @Test
    void proxyPortalStream_flushesSseEventsImmediatelyAndPassesThrough401() throws Exception {
        HttpServer mockAi = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        CountDownLatch allowClose = new CountDownLatch(1);
        mockAi.createContext("/api/v1/ai/portal/stream", exchange -> {
            String auth = exchange.getRequestHeaders().getFirst("Authorization");
            if (auth == null || !auth.startsWith("Bearer ")) {
                byte[] err = "{\"status\":401,\"detail\":\"Authentication token required.\"}".getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().set("Content-Type", "application/json");
                exchange.sendResponseHeaders(401, err.length);
                try (OutputStream os = exchange.getResponseBody()) {
                    os.write(err);
                }
                return;
            }
            exchange.getResponseHeaders().set("Content-Type", "text/event-stream; charset=utf-8");
            exchange.sendResponseHeaders(200, 0);
            OutputStream os = exchange.getResponseBody();
            os.write("event: connected\ndata: {\"status\":\"connected\"}\n\n".getBytes(StandardCharsets.UTF_8));
            os.flush();
            try {
                allowClose.await(5, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
            os.close();
        });
        mockAi.start();

        String originalAi = routes.getAiService();
        routes.setAiService("http://127.0.0.1:" + mockAi.getAddress().getPort());
        try {
            HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build();

            HttpResponse<String> unauthRes = client.send(
                    HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/ai/portal/stream")).GET().build(),
                    HttpResponse.BodyHandlers.ofString()
            );
            assertEquals(401, unauthRes.statusCode());
            assertTrue(unauthRes.body().contains("Authentication token required."));

            HttpResponse<java.io.InputStream> streamRes = client.send(
                    HttpRequest.newBuilder(URI.create("http://127.0.0.1:" + port + "/api/v1/ai/portal/stream"))
                            .GET()
                            .header("Authorization", "Bearer test-token")
                            .build(),
                    HttpResponse.BodyHandlers.ofInputStream()
            );
            assertEquals(200, streamRes.statusCode());
            List<String> lines = new ArrayList<>();
            try (BufferedReader reader = new BufferedReader(new InputStreamReader(streamRes.body(), StandardCharsets.UTF_8))) {
                String l;
                while ((l = reader.readLine()) != null) {
                    lines.add(l);
                    if (l.startsWith("data:")) {
                        break;
                    }
                }
            } finally {
                allowClose.countDown();
            }
            assertTrue(lines.stream().anyMatch(l -> l.contains("connected")), "Expected event:connected immediately, got " + lines);
            assertTrue(lines.stream().anyMatch(l -> l.contains("{\"status\":\"connected\"}")), "Expected connected payload, got " + lines);
        } finally {
            routes.setAiService(originalAi);
            mockAi.stop(0);
        }
    }
}
