package io.mts_fintech.client;

import io.mts_fintech.dto.AiRequest;
import io.mts_fintech.dto.AiResponse;
import org.springframework.http.HttpEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * Клиент для AI сервиса.
 */
@Component
public class PythonAiClient {

    private final RestTemplate restTemplate = new RestTemplate();
    private final String baseUrl;
    private final ObjectMapper mapper = new ObjectMapper();

    public PythonAiClient() {
        this.baseUrl = System.getenv().getOrDefault("PYTHON_AI_URL", "http://localhost:8083");
    }

    public AiResponse analyze(AiRequest request) {
        try {
            // Сериализация запроса для логирования
            String requestJson = mapper.writeValueAsString(request);
            System.out.println("[PythonAiClient] Sending request to AI service: " + requestJson);

            HttpEntity<AiRequest> entity = new HttpEntity<>(request);
            AiResponse response = restTemplate.postForObject(
                    baseUrl + "/evaluate",
                    entity,
                    AiResponse.class
            );

            // Логирование полученного ответа
            String responseJson = mapper.writeValueAsString(response);
            System.out.println("[PythonAiClient] Received response from AI service: " + responseJson);

            return response;
        } catch (Exception e) {
            System.err.println("PythonAiClient unavailable, returning mock. Error: " + e.getMessage());
            e.printStackTrace();
            return new AiResponse(0, "");
        }
    }
}