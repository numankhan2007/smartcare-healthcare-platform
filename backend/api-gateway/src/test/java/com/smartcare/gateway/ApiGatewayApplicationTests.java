package com.smartcare.gateway;

import com.smartcare.gateway.config.GatewayConfig.RouteProperties;
import com.smartcare.gateway.controller.GatewayProxyController;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.context.ActiveProfiles;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ApiGatewayApplicationTests {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private GatewayProxyController controller;

    @Autowired
    private RouteProperties routes;

    @Test
    void contextLoadsAndRoutesResolveToExpectedMicroservices() {
        assertEquals(routes.getUserService(), controller.resolveTargetBase("/api/v1/auth/login"));
        assertEquals(routes.getUserService(), controller.resolveTargetBase("/api/v1/admin/users"));
        assertEquals(routes.getPatientService(), controller.resolveTargetBase("/api/v1/patients/me/profile"));
        assertEquals(routes.getHospitalService(), controller.resolveTargetBase("/api/v1/hospitals"));
        assertEquals(routes.getCaretakerService(), controller.resolveTargetBase("/api/v1/sos/trigger"));
        assertEquals(routes.getHealthService(), controller.resolveTargetBase("/api/v1/diet/summary"));
        assertEquals(routes.getAiService(), controller.resolveTargetBase("/api/v1/ai/symptoms/analyze"));
        assertNull(controller.resolveTargetBase("/api/v1/users-spoof"));
        assertNull(controller.resolveTargetBase("/api/v1/users/../admin/users"));
    }

    @Test
    void routePropertiesNormalizesRenderHostportAndPublicHosts() {
        RouteProperties props = new RouteProperties();
        props.setUserService("smartcare-user:10000");
        props.setAiService("smartcare-ai.onrender.com/");
        assertEquals("http://smartcare-user:10000", props.getUserService());
        assertEquals("https://smartcare-ai.onrender.com", props.getAiService());
    }

    @Test
    void gatewayStatusEndpoint_returnsGatewayUp() throws Exception {
        mockMvc.perform(get("/api/v1/gateway/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gateway").value("UP"))
                .andExpect(jsonPath("$.services.user-service").exists())
                .andExpect(jsonPath("$.services.ai-service").exists());
    }

    @Test
    void proxyRejectsOversizedBodiesBeforeForwarding() throws Exception {
        byte[] oversizedBody = new byte[10 * 1024 * 1024 + 1];
        mockMvc.perform(post("/api/v1/ai/reports/analyze")
                        .contentType("application/octet-stream")
                        .content(oversizedBody))
                .andExpect(status().isPayloadTooLarge());
    }
}
