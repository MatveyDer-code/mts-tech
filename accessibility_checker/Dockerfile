FROM python:3.13-slim

WORKDIR /app

COPY . /app

# Для сборки psycopg2
RUN apt-get update && apt-get install -y \
    build-essential \
    libpq-dev \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --upgrade pip
RUN pip install --no-cache-dir -r requirements.txt

EXPOSE 8083

# Запускаем именно app.py через uvicorn
CMD ["uvicorn", "app:app", "--host", "0.0.0.0", "--port", "8083"]

