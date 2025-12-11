package io.mts_fintech.dto;

import java.util.List;

/**
 * DTO для списка визуальных проблем страницы.
 */
public record VisualDto(
        List<VisualIssue> issues
) {}