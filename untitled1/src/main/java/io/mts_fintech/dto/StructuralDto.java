package io.mts_fintech.dto;

import java.util.List;

/**
 * DTO для списка всех структурных ошибок на странице.
 */
public record StructuralDto(
        List<Issue> issues
) {}