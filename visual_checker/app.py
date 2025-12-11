from fastapi import FastAPI, Query, HTTPException
from checker import evaluator  # используем ваш evaluator.py

app = FastAPI(title="Visual Accessibility Checker API")

@app.get("/visual")
async def visual_check(url: str = Query(..., description="URL сайта для проверки")):
    """
    Получает URL сайта, извлекает CSS и проверяет визуальные ошибки.
    """
    try:
        report = evaluator.evaluate_url_css(url)  # вызываем функцию из evaluator.py
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Запуск:
# uvicorn app:app --host 0.0.0.0 --port 8082 --reload
