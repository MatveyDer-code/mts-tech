package io.mts_fintech.dto;

import com.fasterxml.jackson.annotation.JsonCreator;
import com.fasterxml.jackson.annotation.JsonValue;

public enum Severity {
    MINOR,
    MEDIUM,
    CRITICAL;

    @JsonCreator
    public static Severity fromString(String key) {
        return key == null ? null : Severity.valueOf(key.toUpperCase());
    }

    @JsonValue
    public String toValue() {
        return this.name();
    }
}