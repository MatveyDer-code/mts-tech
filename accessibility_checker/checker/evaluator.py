from gigachat import GigaChat
from dotenv import load_dotenv
import os

load_dotenv()

# === Вставляем ваш ключ прямо в код ===
GIGACHAT_API_KEY = os.getenv("GIGACHAT_API_KEY")


# Создаём экземпляр GigaChat
giga = GigaChat(
    credentials=GIGACHAT_API_KEY,
    scope="GIGACHAT_API_PERS",
    model="GigaChat-Pro",
    verify_ssl_certs=False  # отключаем проверку сертификатов
)


def compute_score(structural_issues, visual_issues, max_critical=15, max_medium=20, max_minor=25):
    """
    Оценка доступности с учётом количества ошибок и их тяжести.
    max_* — максимально возможное количество ошибок для нормализации.
    """
    issues = structural_issues + visual_issues
    if not issues:
        return 100

    # Считаем количество ошибок каждого типа
    counts = {"CRITICAL": 0, "MEDIUM": 0, "MINOR": 0}
    for i in issues:
        sev = i.get("severity", "MINOR").upper()
        if sev in counts:
            counts[sev] += 1

    # Базовые веса
    base_weights = {"CRITICAL": 5, "MEDIUM": 3, "MINOR": 1}

    # Вычисляем взвешенное снижение, нормализованное по max_* для каждой категории
    score_deduction = 0
    score_deduction += base_weights["CRITICAL"] * min(counts["CRITICAL"] / max_critical, 1)
    score_deduction += base_weights["MEDIUM"] * min(counts["MEDIUM"] / max_medium, 1)
    score_deduction += base_weights["MINOR"] * min(counts["MINOR"] / max_minor, 1)

    max_possible = sum(base_weights.values())  # 5+3+1=9
    score = 100 * (1 - score_deduction / max_possible)
    return max(round(score), 0)


def build_combined_prompt(structural_issues, visual_issues):
    """Создаёт один большой prompt, включающий ВСЕ ошибки."""

    parts = []
    parts.append(
        "Ты — эксперт по доступности веб-сайтов. Ты обязан отвечать строго на РУССКОМ ЯЗЫКЕ. "
        "Запрещено использовать английские слова и английские технические термины. "
        "Если термин обычно пишется по-английски, подбери русскоязычный аналог. "
        "Запрещены слова: add, remove, fix, improve, alt, label, contrast, opacity, font, button, image и любые другие английские слова."
    )

    parts.append(
        "Проанализируй КАЖДУЮ ошибку в списке и сформируй ОТДЕЛЬНУЮ рекомендацию для каждой ошибки.\n"
        "Количество рекомендаций ДОЛЖНО строго совпадать с количеством ошибок.\n"
        "Формат вывода строго такой:\n"
        "- Только список рекомендаций\n"
        "- Каждая рекомендация — строго на новой строке\n"
        "- Формат строки: \"1. текст рекомендации\", \"2. текст рекомендации\" и так далее\n"
        "- Никаких заголовков, JSON, Markdown, символов списка, кавычек или лишних пояснений\n"
        "- Только обычный текст по одной рекомендации на каждую строку\n"
        "- Для визуальных ошибок указывай selector\n"
        "- Для структурных ошибок указывай selector и суть проблемы\n"
        "Повторяю: одна ошибка — одна рекомендация, по порядку."
    )




    if structural_issues:
        parts.append("\n=== Структурные ошибки ===")
        for issue in structural_issues:
            parts.append(
                f"- Элемент {issue.get('selector')}: {issue.get('type')} — {issue.get('explanation')} (серьёзность: {issue.get('severity')})"
            )

    if visual_issues:
        parts.append("\n=== Визуальные ошибки ===")
        for issue in visual_issues:
            parts.append(
                f"- Элемент {issue.get('selector')}: контраст={issue.get('contrastRatio')}, "
                f"шрифт={issue.get('fontSize')}px, прозрачность={issue.get('opacity')} (серьёзность: {issue.get('severity')})"
            )

    parts.append(
        "\nСформируй структурированный список рекомендаций по улучшению доступности. "
        "Пиши по-русски, кратко, по пунктам."
    )

    return "\n".join(parts)


def generate_comment_gigachat(prompt: str):
    """Отправка единого prompt в GigaChat и получение большого ответа."""
    try:
        response = giga.chat(prompt)
        msg = response.choices[0].message.content
        return msg.strip()
    except Exception as e:
        return f"Не удалось сгенерировать рекомендации: {e}"


def evaluate_accessibility(data):
    """Основная функция оценки: создаёт один общий запрос в GigaChat."""

    structural_issues = data.get("structural", {}).get("issues", [])
    visual_issues = data.get("visual", {}).get("issues", [])

    # Итоговая оценка
    accessibility_score = compute_score(structural_issues, visual_issues)

    # Один prompt на все ошибки
    prompt = build_combined_prompt(structural_issues, visual_issues)
    ai_comment = generate_comment_gigachat(prompt)

    return {
        "accessibilityScore": accessibility_score,
        "aiComment": ai_comment
    }


# === Пример использования ===
if __name__ == "__main__":
    example_data = {
        "structural": {
            "issues": [
                {"type": "missing_alt", "selector": "img[src='/banner.png']", "explanation": "Изображение без alt", "severity": "CRITICAL"},
                {"type": "missing_label", "selector": "input[name='email']", "explanation": "Нет label для поля ввода", "severity": "MEDIUM"}
            ]
        },
        "visual": {
            "issues": [
                {"selector": "#submitButton", "contrastRatio": 2.3, "fontSize": 10, "opacity": 0.5, "severity": "CRITICAL"},
                {"selector": ".header-text", "contrastRatio": 3.5, "fontSize": 12, "opacity": 1, "severity": "MEDIUM"}
            ]
        }
    }

    result = evaluate_accessibility(example_data)
    print(result)
