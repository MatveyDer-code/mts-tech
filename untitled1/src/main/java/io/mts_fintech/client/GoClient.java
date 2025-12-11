package io.mts_fintech.client;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.mts_fintech.dto.StructuralDto;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;

@Component
public class GoClient {

    private final RestTemplate restTemplate = new RestTemplate();
    private final String baseUrl;
    private final ObjectMapper mapper;

    public GoClient() {
        this.baseUrl = System.getenv().getOrDefault("GO_SERVICE_URL", "http://localhost:8081");
        this.mapper = new ObjectMapper()
                .configure(DeserializationFeature.READ_ENUMS_USING_TO_STRING, true)
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false);
    }

    public StructuralDto analyze(String siteUrl) {
        try {
            String encodedUrl = URLEncoder.encode(siteUrl, StandardCharsets.UTF_8);
            String requestUrl = baseUrl + "/analyze?url=" + encodedUrl;
            System.out.println("[GoClient] Calling URL: " + requestUrl);

            String resp = restTemplate.getForObject(requestUrl, String.class);
            System.out.println("[GoClient] Response: " + resp);

            ObjectMapper mapper = new ObjectMapper()
                    .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, false)
                    .configure(DeserializationFeature.READ_ENUMS_USING_TO_STRING, true);

            return mapper.readValue(resp, StructuralDto.class);

        } catch (Exception e) {
            System.out.println("GoClient unavailable, returning mock: " + e.getMessage());
            e.printStackTrace();
            return new StructuralDto(java.util.List.of());
        }
    }
}