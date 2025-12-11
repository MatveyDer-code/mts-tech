package io.mts_fintech.dto;

/**
 * DTO для краткой сводки найденных ошибок.
 */
public record SummaryDto(
        long critical,
        long medium,
        long minor
) {}