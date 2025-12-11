package io.mts_fintech.controller;

import io.mts_fintech.dto.ReportDto;
import io.mts_fintech.service.ReportService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Контроллер для генерации отчёта по доступности сайта.
 */
@RestController
@RequiredArgsConstructor
@CrossOrigin(origins = "http://localhost")
public class ReportController {

    private final ReportService reportService;

    @GetMapping("/report")
    public ResponseEntity<ReportDto> generateReport(@RequestParam String url) {
        try {
            if (url == null || url.isBlank()) {
                return ResponseEntity.badRequest().build();
            }

            ReportDto report = reportService.generateReport(url);
            return ResponseEntity.ok(report);

        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).build();
        }
    }
}