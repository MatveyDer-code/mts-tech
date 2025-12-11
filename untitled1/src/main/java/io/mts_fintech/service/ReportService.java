package io.mts_fintech.service;

import io.mts_fintech.client.GoClient;
import io.mts_fintech.client.PythonAiClient;
import io.mts_fintech.client.PythonVisualClient;
import io.mts_fintech.dto.*;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.concurrent.CompletableFuture;

/**
 * Сервис, который собирает данные от Go, Python и AI сервисов.
 * Параллельно вызывает GoClient и PythonVisualClient и формирует финальный отчёт.
 */
@Service
@RequiredArgsConstructor
public class ReportService {

    private final GoClient goClient;
    private final PythonVisualClient visualClient;
    private final PythonAiClient aiClient;

    public ReportDto generateReport(String url) {
        try {
            // Параллельный запуск структурного и визуального анализа
            CompletableFuture<StructuralDto> structuralFuture =
                    CompletableFuture.supplyAsync(() -> goClient.analyze(url));
            CompletableFuture<VisualDto> visualFuture =
                    CompletableFuture.supplyAsync(() -> visualClient.analyze(url));

            // Ждём завершения обоих вызовов
            CompletableFuture.allOf(structuralFuture, visualFuture).join();

            StructuralDto structural = structuralFuture.get();
            VisualDto visual = visualFuture.get();

            // Отправляем объединённые данные в AI
            AiResponse ai = aiClient.analyze(new AiRequest(structural, visual));

            // Подсчёт ошибок по критичности
            long criticalCount = structural.issues().stream()
                    .filter(i -> i.severity() == Severity.CRITICAL)
                    .count();

            long mediumCount = visual.issues().stream()
                    .filter(i -> i.severity() == Severity.MEDIUM)
                    .count();

            long minorCount = visual.issues().stream()
                    .filter(i -> i.severity() == Severity.MINOR)
                    .count();

            SummaryDto summary = new SummaryDto(
                    criticalCount,
                    mediumCount,
                    minorCount
            );

            return new ReportDto(url, summary, structural.issues(), visual.issues(), ai);

        } catch (Exception e) {
            e.printStackTrace();
            // Возвращаем пустой отчёт при ошибке
            return new ReportDto(
                    url,
                    new SummaryDto(0, 0, 0),
                    java.util.List.of(),
                    java.util.List.of(),
                    new AiResponse(0, "Ошибка при генерации отчёта")
            );
        }
    }
}