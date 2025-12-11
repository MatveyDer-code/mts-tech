package io.mts_fintech.dto;

/**
 * DTO ответа AI-сервиса с оценкой доступности и рекомендациями.
 */
public record AiResponse(
        int accessibilityScore,
        String aiComment
) {}