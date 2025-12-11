package io.mts_fintech.client;

import io.mts_fintech.dto.VisualDto;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Component
public class PythonVisualClient {

    private final RestTemplate restTemplate = new RestTemplate();
    private final String baseUrl;

    public PythonVisualClient() {
        this.baseUrl = System.getenv().getOrDefault("PYTHON_VISUAL_URL", "http://localhost:8082");
    }

    public VisualDto analyze(String siteUrl) {
        try {
            String encodedUrl = URLEncoder.encode(siteUrl, StandardCharsets.UTF_8);
            String requestUrl = baseUrl + "/visual?url=" + encodedUrl;

            System.out.println("[PythonVisualClient] Calling URL: " + requestUrl);

            // Получаем строку и десериализуем через ObjectMapper
            String resp = restTemplate.getForObject(requestUrl, String.class);
            System.out.println("[PythonVisualClient] Response: " + resp);

            com.fasterxml.jackson.databind.ObjectMapper mapper = new com.fasterxml.jackson.databind.ObjectMapper();
            return mapper.readValue(resp, VisualDto.class);

        } catch (Exception e) {
            System.out.println("PythonVisualClient unavailable, returning mock: " + e.getMessage());
            return new VisualDto(java.util.List.of());
        }
    }
}