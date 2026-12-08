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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
        assertEquals(routes.getPatientService(), controller.resolveTargetBase("/api/v1/patients/me/profile"));
        assertEquals(routes.getHospitalService(), controller.resolveTargetBase("/api/v1/hospitals"));
        assertEquals(routes.getCaretakerService(), controller.resolveTargetBase("/api/v1/sos/trigger"));
        assertEquals(routes.getHealthService(), controller.resolveTargetBase("/api/v1/diet/summary"));
        assertEquals(routes.getAiService(), controller.resolveTargetBase("/api/v1/ai/symptoms/analyze"));
    }

    @Test
    void gatewayStatusEndpoint_returnsGatewayUp() throws Exception {
        mockMvc.perform(get("/api/v1/gateway/status"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.gateway").value("UP"))
                .andExpect(jsonPath("$.services.user-service").exists())
                .andExpect(jsonPath("$.services.ai-service").exists());
    }
}
