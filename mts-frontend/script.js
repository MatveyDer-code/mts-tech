document.addEventListener("DOMContentLoaded", () => {
    const API = "http://localhost:8080";

    // Константы из Python сервиса
    const MIN_CONTRAST_RATIO = 4.5;
    const MIN_FONT_SIZE_PX = 12;
    const MIN_OPACITY = 0.5;

    const form = document.getElementById("urlForm");
    const urlInput = document.getElementById("urlInput");
    const clearBtn = document.getElementById("clearBtn");
    const pdfBtn = document.getElementById("pdfBtn");

    const loader = document.getElementById("loader");
    const result = document.getElementById("result");
    const about = document.getElementById("aboutBlock");

    const structuralList = document.getElementById("structuralList");
    const visualList = document.getElementById("visualList");
    const aiComment = document.getElementById("aiComment");

    // Элементы счетчиков
    const structuralCountEl = document.getElementById("structuralCount");
    const visualCountEl = document.getElementById("visualCount");
    const accessibilityScoreEl = document.getElementById("accessibilityScore");

    const summaryChartCanvas = document.getElementById("summaryChart");
    const barChartCanvas = document.getElementById("barChart");
    const selectorChartCanvas = document.getElementById("selectorChart");
    const tagChartCanvas = document.getElementById("tagChart");

    // Статистика
    const totalIssuesEl = document.getElementById("totalIssues");
    const criticalIssuesEl = document.getElementById("criticalIssues");
    const mediumIssuesEl = document.getElementById("mediumIssues");
    const minorIssuesEl = document.getElementById("minorIssues");

    let pieChart, barChart, selectorChart, tagChart;
    let currentReportData = null;

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const url = urlInput.value;

        if (!url) return;

        loader.classList.remove("hidden");
        result.classList.add("hidden");
        about.classList.add("hidden");

        try {
            const res = await fetch(`${API}/report?url=${encodeURIComponent(url)}`);
            const data = await res.json();

            console.log("[DEBUG] Received JSON:", data);

            loader.classList.add("hidden");
            result.classList.remove("hidden");

            currentReportData = data;
            render(data);
        } catch (err) {
            loader.classList.add("hidden");
            console.error(err);
            alert("Ошибка запроса к API: " + err.message);
        }
    });

    clearBtn.addEventListener("click", () => {
        urlInput.value = "";
        result.classList.add("hidden");
        about.classList.remove("hidden");
        if (pieChart) pieChart.destroy();
        if (barChart) barChart.destroy();
        if (selectorChart) selectorChart.destroy();
        if (tagChart) tagChart.destroy();
        currentReportData = null;
    });

    pdfBtn.addEventListener("click", generatePDF);

    function render(data) {
        document.getElementById("reportTitle").textContent = `Отчёт для: ${data.url}`;

        updateStats(data);
        renderCharts(data);
        renderStructuralIssues(data.structuralIssues);
        renderVisualIssues(data.visualIssues);
        renderAI(data.ai);

        initAccordions();
    }

    function updateStats(data) {
        console.log('[DEBUG] updateStats вызвана с данными:', data);

        // Используем данные из summary, если они есть
        let critical, medium, minor, total;

        if (data.summary) {
            // Берем данные напрямую из summary
            critical = data.summary.critical || 0;
            medium = data.summary.medium || 0;
            minor = data.summary.minor || 0;
            total = critical + medium + minor;

            console.log('[DEBUG] Используем данные из summary:', {
                critical,
                medium,
                minor,
                total,
                rawSummary: data.summary
            });
        } else {
            // Если summary нет, считаем вручную (резервный вариант)
            const structuralIssues = data.structuralIssues || [];
            const visualIssues = data.visualIssues || [];
            const allIssues = [...structuralIssues, ...visualIssues];

            critical = allIssues.filter(issue =>
                issue.severity === 'CRITICAL' || determineVisualSeverity(issue) === 'CRITICAL'
            ).length;

            medium = allIssues.filter(issue =>
                issue.severity === 'MEDIUM' || determineVisualSeverity(issue) === 'MEDIUM'
            ).length;

            minor = allIssues.filter(issue =>
                issue.severity === 'MINOR' || determineVisualSeverity(issue) === 'MINOR'
            ).length;

            total = critical + medium + minor;

            console.log('[DEBUG] Summary нет, считаем вручную:', {
                critical,
                medium,
                minor,
                total,
                structuralIssuesCount: structuralIssues.length,
                visualIssuesCount: visualIssues.length
            });
        }

        // Логируем значения перед обновлением DOM
        console.log('[DEBUG] Обновляем DOM значениями:', { total, critical, medium, minor });

        // Обновляем DOM элементы реальными данными
        totalIssuesEl.textContent = total;
        criticalIssuesEl.textContent = critical;
        mediumIssuesEl.textContent = medium;
        minorIssuesEl.textContent = minor;

        // Проверяем, что значения установились правильно
        console.log('[DEBUG] После обновления DOM:', {
            totalIssues: totalIssuesEl.textContent,
            criticalIssues: criticalIssuesEl.textContent,
            mediumIssues: mediumIssuesEl.textContent,
            minorIssues: minorIssuesEl.textContent
        });

        // Обновляем счетчики в аккордеонах (это отдельные данные)
        const structuralIssues = data.structuralIssues || [];
        const visualIssues = data.visualIssues || [];
        structuralCountEl.textContent = structuralIssues.length;
        visualCountEl.textContent = visualIssues.length;

        // Обновляем Оценку доступности из JSON
        const score = data.ai?.accessibilityScore || 0;
        accessibilityScoreEl.textContent = score;

        // Добавляем цветовую индикацию для score
        updateScoreColor(score);

        // Логируем полную статистику для отладки
        console.log('[DEBUG] Полная статистика:', {
            summary: data.summary,
            structuralIssues: structuralIssues.length,
            visualIssues: visualIssues.length,
            calculated: { total, critical, medium, minor },
            score,
            DOMElements: {
                totalIssues: totalIssuesEl,
                criticalIssues: criticalIssuesEl,
                mediumIssues: mediumIssuesEl,
                minorIssues: minorIssuesEl
            }
        });
    }

    function updateScoreColor(score) {
        const scoreElement = accessibilityScoreEl;
        scoreElement.className = 'score-value';

        if (score >= 80) {
            scoreElement.style.color = '#10b981';
        } else if (score >= 60) {
            scoreElement.style.color = '#f59e0b';
        } else {
            scoreElement.style.color = '#e30611';
        }
    }

    function renderStructuralIssues(issues) {
        structuralList.innerHTML = "";

        if (!issues || issues.length === 0) {
            structuralList.innerHTML = '<li class="no-issues">✅ Структурных ошибок не найдено</li>';
            return;
        }

        issues.forEach(item => {
            const severityClass = `issue-${item.severity?.toLowerCase() || 'medium'}`;
            const badgeClass = `severity-${item.severity?.toLowerCase() || 'medium'}`;

            const explanation = escapeHtml(item.explanation || "Структурная проблема доступности");
            const selector = escapeHtml(item.selector || "");
            const additionalInfo = escapeHtml(item.additionalInfo || "");

            structuralList.innerHTML += `
                <li class="issue-item ${severityClass}">
                    <div class="issue-header">
                        <span class="severity-badge ${badgeClass}">${item.severity || 'MEDIUM'}</span>
                        <strong>${explanation}</strong>
                    </div>
                    ${additionalInfo ? `<div class="issue-content">${additionalInfo}</div>` : ''}
                    ${selector ? `<code class="issue-selector">Элемент: ${selector}</code>` : ''}
                </li>`;
        });
    }

    function renderVisualIssues(issues) {
        visualList.innerHTML = "";

        if (!issues || issues.length === 0) {
            visualList.innerHTML = '<li class="no-issues">✅ Визуальных ошибок не найдено</li>';
            return;
        }

        issues.forEach(item => {
            const severity = determineVisualSeverity(item);
            const severityClass = `issue-${severity.toLowerCase()}`;
            const badgeClass = `severity-${severity.toLowerCase()}`;

            visualList.innerHTML += `
                <li class="issue-item ${severityClass}">
                    <div class="issue-header">
                        <span class="severity-badge ${badgeClass}">${severity}</span>
                        <strong>${getVisualIssueTitle(item)}</strong>
                    </div>
                    <div class="issue-content">
                        ${getVisualIssueDescription(item)}
                    </div>
                    <div class="issue-details">
                        ${getVisualIssueDetails(item)}
                    </div>
                    ${item.selector ? `<code class="issue-selector">Селектор: ${escapeHtml(item.selector)}</code>` : ''}
                </li>`;
        });
    }

    function determineVisualSeverity(issue) {
        const contrastRatio = issue.contrastRatio || 21;
        const fontSize = issue.fontSize || 12;
        const opacity = issue.opacity || 1.0;

        if (contrastRatio < MIN_CONTRAST_RATIO || fontSize < MIN_FONT_SIZE_PX || opacity < MIN_OPACITY) {
            return "CRITICAL";
        } else if (contrastRatio < MIN_CONTRAST_RATIO + 1 || fontSize < MIN_FONT_SIZE_PX + 2) {
            return "MEDIUM";
        } else {
            return "MINOR";
        }
    }

    function getVisualIssueTitle(issue) {
        const contrastRatio = issue.contrastRatio;
        const fontSize = issue.fontSize;
        const opacity = issue.opacity;

        if (contrastRatio < MIN_CONTRAST_RATIO) {
            return "Низкий контраст текста";
        } else if (fontSize < MIN_FONT_SIZE_PX) {
            return "Слишком маленький размер шрифта";
        } else if (opacity < MIN_OPACITY) {
            return "Низкая прозрачность элемента";
        } else if (contrastRatio < MIN_CONTRAST_RATIO + 1) {
            return "Пограничный контраст текста";
        } else if (fontSize < MIN_FONT_SIZE_PX + 2) {
            return "Маленький размер шрифта";
        } else {
            return "Визуальная проблема доступности";
        }
    }

    function getVisualIssueDescription(issue) {
        const contrastRatio = issue.contrastRatio;
        const fontSize = issue.fontSize;
        const opacity = issue.opacity;

        if (contrastRatio < MIN_CONTRAST_RATIO) {
            return `Критически низкий коэффициент контрастности: ${contrastRatio}:1. Текст плохо читается для пользователей с ослабленным зрением.`;
        } else if (fontSize < MIN_FONT_SIZE_PX) {
            return `Размер шрифта ${fontSize}px слишком мал для комфортного чтения. Может вызывать трудности у пользователей с ослабленным зрением.`;
        } else if (opacity < MIN_OPACITY) {
            return `Низкая прозрачность элемента (${opacity}) может сделать контент плохо видимым для некоторых пользователей.`;
        } else if (contrastRatio < MIN_CONTRAST_RATIO + 1) {
            return `Коэффициент контрастности ${contrastRatio}:1 близок к минимально допустимому. Рекомендуется улучшить.`;
        } else if (fontSize < MIN_FONT_SIZE_PX + 2) {
            return `Размер шрифта ${fontSize}px может быть недостаточным для некоторых пользователей.`;
        } else {
            return "Общая визуальная проблема, влияющая на доступность контента.";
        }
    }

    function getVisualIssueDetails(issue) {
        const details = [];

        if (issue.contrastRatio) {
            const status = issue.contrastRatio >= MIN_CONTRAST_RATIO ? '✅' : '❌';
            details.push(`${status} Контраст: ${issue.contrastRatio}:1 (мин. ${MIN_CONTRAST_RATIO}:1)`);
        }

        if (issue.fontSize) {
            const status = issue.fontSize >= MIN_FONT_SIZE_PX ? '✅' : '❌';
            details.push(`${status} Размер шрифта: ${issue.fontSize}px (мин. ${MIN_FONT_SIZE_PX}px)`);
        }

        if (issue.opacity) {
            const status = issue.opacity >= MIN_OPACITY ? '✅' : '❌';
            details.push(`${status} Прозрачность: ${issue.opacity} (мин. ${MIN_OPACITY})`);
        }

        return details.join(' • ');
    }

    function extractSelectorsAndTags(issues) {
        const selectorCount = {};
        const tagCount = {};

        issues.forEach(issue => {
            if (issue.selector) {
                // Считаем селекторы
                const selector = issue.selector.split(' ')[0]; // Берем первый элемент селектора
                selectorCount[selector] = (selectorCount[selector] || 0) + 1;

                // Извлекаем теги из селекторов
                const tagMatch = selector.match(/^([a-zA-Z][a-zA-Z0-9]*)/);
                if (tagMatch) {
                    const tag = tagMatch[1].toLowerCase();
                    tagCount[tag] = (tagCount[tag] || 0) + 1;
                }
            }
        });

        return { selectorCount, tagCount };
    }

    function renderCharts(data) {
        // Используем данные из summary или считаем вручную
        let summary;
        if (data.summary) {
            summary = data.summary;
        } else {
            const structuralIssues = data.structuralIssues || [];
            const visualIssues = data.visualIssues || [];
            const allIssues = [...structuralIssues, ...visualIssues];

            summary = {
                critical: allIssues.filter(issue =>
                    issue.severity === 'CRITICAL' || determineVisualSeverity(issue) === 'CRITICAL'
                ).length,
                medium: allIssues.filter(issue =>
                    issue.severity === 'MEDIUM' || determineVisualSeverity(issue) === 'MEDIUM'
                ).length,
                minor: allIssues.filter(issue =>
                    issue.severity === 'MINOR' || determineVisualSeverity(issue) === 'MINOR'
                ).length
            };
        }

        const total = summary.critical + summary.medium + summary.minor;

        // Уничтожаем старые графики
        if (pieChart) pieChart.destroy();
        if (barChart) barChart.destroy();
        if (selectorChart) selectorChart.destroy();
        if (tagChart) tagChart.destroy();

        // Круговая диаграмма - типы ошибок (используем реальные данные)
        pieChart = new Chart(summaryChartCanvas, {
            type: "pie",
            data: {
                labels: ["Критические", "Средние", "Незначительные"],
                datasets: [{
                    data: [summary.critical, summary.medium, summary.minor],
                    backgroundColor: ["#e30611", "#f59e0b", "#10b981"],
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const value = context.raw;
                                const percent = total ? ((value / total) * 100).toFixed(1) : 0;
                                return `${context.label}: ${value} (${percent}%)`;
                            }
                        }
                    }
                }
            }
        });

        // Столбчатая диаграмма - структурные vs визуальные (реальные данные)
        const structuralCount = data.structuralIssues?.length || 0;
        const visualCount = data.visualIssues?.length || 0;

        barChart = new Chart(barChartCanvas, {
            type: "bar",
            data: {
                labels: ["Структурные", "Визуальные"],
                datasets: [{
                    data: [structuralCount, visualCount],
                    backgroundColor: ["#1e40af", "#8b5cf6"],
                    borderWidth: 0,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: Math.max(1, Math.ceil(Math.max(structuralCount, visualCount) / 5))
                        },
                        grid: {
                            color: '#f1f5f9'
                        }
                    },
                    x: {
                        grid: {
                            display: false
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });

        // Диаграмма топ селекторов (реальные данные)
        const allIssues = [...(data.structuralIssues || []), ...(data.visualIssues || [])];
        const { selectorCount, tagCount } = extractSelectorsAndTags(allIssues);

        const topSelectors = Object.entries(selectorCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8);

        selectorChart = new Chart(selectorChartCanvas, {
            type: 'bar',
            data: {
                labels: topSelectors.map(item => item[0]),
                datasets: [{
                    label: 'Ошибок',
                    data: topSelectors.map(item => item[1]),
                    backgroundColor: '#3b82f6',
                    borderRadius: 6
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                indexAxis: 'y',
                scales: {
                    x: {
                        beginAtZero: true,
                        ticks: {
                            stepSize: 1
                        }
                    }
                },
                plugins: {
                    legend: {
                        display: false
                    }
                }
            }
        });

        // Диаграмма распределения по тегам (реальные данные)
        const topTags = Object.entries(tagCount)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 6);

        tagChart = new Chart(tagChartCanvas, {
            type: 'doughnut',
            data: {
                labels: topTags.map(item => item[0]),
                datasets: [{
                    data: topTags.map(item => item[1]),
                    backgroundColor: [
                        '#1e40af', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe', '#dbeafe'
                    ]
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom'
                    }
                }
            }
        });

        // Логируем данные графиков для отладки
        console.log('[DEBUG] Данные для графиков:', {
            summary,
            structuralCount,
            visualCount,
            topSelectors,
            topTags
        });
    }

    function renderAI(ai) {
        aiComment.innerHTML = "";
        if (!ai || !ai.aiComment) {
            aiComment.innerHTML = '<p class="no-issues">AI рекомендации не сгенерированы</p>';
            return;
        }

        const lines = ai.aiComment.split("\n").filter(x => x.trim().length > 0);

        lines.forEach(line => {
            const escapedLine = escapeHtml(line.trim());
            const p = document.createElement('p');
            p.innerHTML = escapedLine;
            aiComment.appendChild(p);
        });
    }

    function initAccordions() {
        document.querySelectorAll(".accordion").forEach(btn => {
            btn.addEventListener("click", () => {
                const isActive = btn.classList.contains("active");
                const panel = btn.nextElementSibling;

                // Закрываем все остальные аккордеоны
                document.querySelectorAll(".accordion").forEach(otherBtn => {
                    if (otherBtn !== btn) {
                        otherBtn.classList.remove("active");
                        const otherPanel = otherBtn.nextElementSibling;
                        otherPanel.style.maxHeight = null;
                        otherPanel.classList.remove("active");
                    }
                });

                // Переключаем текущий аккордеон
                btn.classList.toggle("active");

                if (!isActive) {
                    panel.style.maxHeight = panel.scrollHeight + "px";
                    panel.classList.add("active");
                } else {
                    panel.style.maxHeight = null;
                    panel.classList.remove("active");
                }
            });
        });
    }

    async function generatePDF() {
        if (!currentReportData) {
            alert('Нет данных для генерации отчета');
            return;
        }

        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF('p', 'mm', 'a4');

        // === 1. Сохраняем исходные состояния ===
        const originalStates = {
            accordions: [],
            panels: [],
            issueItems: [],
            aiComments: [],
            scoreStyle: document.querySelector('.score-section')?.getAttribute('style'),
            scoreClasses: document.querySelector('.score-section')?.className
        };

        const scoreSection = document.querySelector('.score-section');
        if (scoreSection) {
            scoreSection.style.display = 'none';
        }

        document.querySelectorAll('.accordion').forEach((btn, i) => {
            originalStates.accordions[i] = {
                classes: [...btn.classList],
                style: btn.getAttribute('style')
            };
            btn.classList.add('force-pdf-display');
            btn.style.cssText = `
                display:flex !important;
                opacity:1 !important;
                background:linear-gradient(135deg,#1e40af,#3b82f6) !important;
                color:white !important;
                border:2px solid #1e40af !important;
            `;
        });

        document.querySelectorAll('.panel-acc').forEach((panel, i) => {
            originalStates.panels[i] = {
                classes: [...panel.classList],
                style: panel.getAttribute('style')
            };
            panel.style.cssText = `
                display:block !important;
                opacity:1 !important;
                max-height:none !important;
                height:auto !important;
                background:white !important;
                border:2px solid #e2e8f0 !important;
                border-top:none !important;
            `;
        });

        document.querySelectorAll('.issue-item').forEach((item, i) => {
            originalStates.issueItems[i] = {
                classes: [...item.classList],
                style: item.getAttribute('style')
            };
            item.style.cssText = `
                background:white !important;
                border:2px solid #e2e8f0 !important;
                margin-bottom:15px !important;
                display:block !important;
            `;
        });

        document.querySelectorAll('.ai-comment p').forEach((p, i) => {
            originalStates.aiComments[i] = {
                classes: [...p.classList],
                style: p.getAttribute('style')
            };
            p.style.cssText = `
                background:white !important;
                border:1px solid #e2e8f0 !important;
                box-shadow:0 2px 8px rgba(0,0,0,0.1) !important;
                display:block !important;
                margin-bottom:15px !important;
                padding:20px !important;
            `;
        });

        // === Ждём рендера ===
        await new Promise(r => setTimeout(r, 300));

        // === 2. html2canvas со стабильным клоном ===
        let canvas;
        try {
            canvas = await html2canvas(document.getElementById('result'), {
                scale: 2,
                useCORS: true,
                logging: false,
                backgroundColor: '#ffffff',
                removeContainer: false,
                onclone: clonedDoc => {
                    const cloneWindow = clonedDoc.defaultView;

                    // скрываем оценку в клоне
                    const scoreClone = clonedDoc.querySelector('.score-section');
                    if (scoreClone) scoreClone.style.display = 'none';

                    // убеждаемся, что элементы видны
                    clonedDoc.querySelectorAll('*').forEach(el => {
                        const style = cloneWindow.getComputedStyle(el);
                        if (style.display === 'none' || style.visibility === 'hidden') {
                            el.style.display = 'block';
                            el.style.visibility = 'visible';
                        }
                    });
                }
            });
        } catch (e) {
            alert("Ошибка при рендере PDF");
            console.error(e);
            restoreOriginalState(originalStates);
            return;
        }

        // === 3. Генерация PDF ===
        const imgData = canvas.toDataURL('image/png', 1.0);

        const pageWidth = 210;
        const pageHeight = 297;

        const imgWidth = pageWidth - 20;
        const imgHeight = (canvas.height * imgWidth) / canvas.width;

        let heightLeft = imgHeight;
        let position = 10;

        pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;

        while (heightLeft > 0) {
            pdf.addPage();
            position = heightLeft - imgHeight + 10;
            pdf.addImage(imgData, 'PNG', 10, position, imgWidth, imgHeight);
            heightLeft -= pageHeight;
        }

        const domain = new URL(currentReportData.url).hostname;
        const filename = `accessibility-report-${domain}-${new Date().toISOString().split('T')[0]}.pdf`;
        pdf.save(filename);

        // === 4. Восстановление состояния ===
        restoreOriginalState(originalStates);

        function restoreOriginalState(state) {
            if (scoreSection) {
                if (state.scoreStyle) scoreSection.setAttribute('style', state.scoreStyle);
                else scoreSection.removeAttribute('style');
                scoreSection.className = state.scoreClasses;
            }

            document.querySelectorAll('.accordion').forEach((btn, i) => {
                btn.className = state.accordions[i].classes.join(' ');
                restoreStyle(btn, state.accordions[i].style);
            });

            document.querySelectorAll('.panel-acc').forEach((panel, i) => {
                panel.className = state.panels[i].classes.join(' ');
                restoreStyle(panel, state.panels[i].style);
            });

            document.querySelectorAll('.issue-item').forEach((item, i) => {
                item.className = state.issueItems[i].classes.join(' ');
                restoreStyle(item, state.issueItems[i].style);
            });

            document.querySelectorAll('.ai-comment p').forEach((p, i) => {
                p.className = state.aiComments[i].classes.join(' ');
                restoreStyle(p, state.aiComments[i].style);
            });
        }

        function restoreStyle(el, style) {
            if (style) el.setAttribute('style', style);
            else el.removeAttribute('style');
        }
    }

    // Функция для экранирования HTML-тегов
    function escapeHtml(unsafe) {
        return unsafe
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Кнопка "Наверх"
    const toTopBtn = document.getElementById("toTopBtn");

    window.addEventListener('scroll', () => {
        if (window.pageYOffset > 300) {
            toTopBtn.classList.remove('hidden');
        } else {
            toTopBtn.classList.add('hidden');
        }
    });

    toTopBtn.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
});