package io.mts_fintech.dto;

import java.util.List;

/**
 * DTO финального отчёта, который возвращается фронту.
 */
public record ReportDto(
        String url,
        SummaryDto summary,
        List<Issue> structuralIssues,
        List<VisualIssue> visualIssues,
        AiResponse ai
) {}