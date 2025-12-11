package io.mts_fintech.dto;

import java.util.List;

/**
 * DTO для визуальных проблем элементов на странице.
 * Содержит только фактические вычисленные значения:
 * контраст текста, размер шрифта и прозрачность.
 * Рекомендованные значения известны фронту или задаются отдельно.
 */
public record VisualIssue(
        String selector,
        double contrastRatio,
        double fontSize,
        double opacity,
        Severity severity
) {}

