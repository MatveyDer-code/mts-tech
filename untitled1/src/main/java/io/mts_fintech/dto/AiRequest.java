package io.mts_fintech.dto;

/**
 * DTO запроса к AI-сервису с данными структурного и визуального анализа.
 */
public record AiRequest(
        StructuralDto structural,
        VisualDto visual
) {}