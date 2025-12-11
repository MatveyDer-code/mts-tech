# ---------- Build stage ----------
FROM eclipse-temurin:21-jdk-jammy AS build

WORKDIR /app

# Копируем Gradle и wrapper
COPY build.gradle.kts ./
COPY settings.gradle.kts ./
COPY gradlew .
COPY gradle gradle

# Копируем исходники
COPY src src

RUN chmod +x ./gradlew

# Собираем Spring Boot jar
RUN ./gradlew clean bootJar --no-daemon


# ---------- Runtime stage ----------
FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app

# Копируем JAR из первого контейнера
COPY --from=build /app/build/libs/*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]