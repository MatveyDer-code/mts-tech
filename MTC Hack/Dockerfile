# Stage 1: сборка
FROM golang:1.24.4-alpine AS builder

# Установка зависимостей
RUN apk add --no-cache git

# Создаём рабочую директорию
WORKDIR /app

# Копируем go.mod и go.sum (для кэширования зависимостей)
COPY go.mod go.sum ./
RUN go mod download

# Копируем исходники
COPY . .

# Собираем бинарник (статически, без CGO)
RUN CGO_ENABLED=0 GOOS=linux go build -ldflags="-s -w" -o /access-analyzer main.go

# Stage 2: финальный образ
FROM alpine:3.20

# Минимальные зависимости (для DNS и SSL)
RUN apk add --no-cache ca-certificates tzdata && \
    update-ca-certificates

# Копируем бинарник
COPY --from=builder /access-analyzer /access-analyzer

# Небходимые порты
EXPOSE 8081

# Запуск
CMD ["/access-analyzer"]