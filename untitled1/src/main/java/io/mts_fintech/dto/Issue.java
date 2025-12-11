package io.mts_fintech.dto;

/**
 * Описывает одну структурную ошибку на странице.
 */
public record Issue(
        String type,
        String selector,
        String explanation,
        Severity severity
) {}