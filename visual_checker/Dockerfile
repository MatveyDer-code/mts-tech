# Используем облегчённый Python 3.13
FROM python:3.13-slim

# Рабочая директория внутри контейнера
WORKDIR /app

# Копируем весь проект
COPY . /app

# Для некоторых пакетов может понадобиться build-essential
RUN apt-get update && apt-get install -y \
    build-essential \
    && rm -rf /var/lib/apt/lists/*

# Обновляем pip
RUN pip install --upgrade pip

# Устанавливаем зависимости
RUN pip install --no-cache-dir -r requirements.txt

# Пробрасываем порт FastAPI
EXPOSE 8082

# Запускаем FastAPI приложение
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8082"]
