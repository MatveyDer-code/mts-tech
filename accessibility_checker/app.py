from fastapi import FastAPI, HTTPException, Request
from checker import evaluator

app = FastAPI(title="Accessibility Checker AI")

@app.post("/evaluate")
async def evaluate(request: Request):
    try:
        data = await request.json()
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Invalid JSON: {e}")

    result = evaluator.evaluate_accessibility(data)
    return result
