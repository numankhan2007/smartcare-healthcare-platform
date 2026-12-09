CREATE TABLE patient_service.patient_profiles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE,
    age INTEGER,
    gender VARCHAR(32),
    blood_group VARCHAR(12),
    height_cm DOUBLE PRECISION,
    weight_kg DOUBLE PRECISION,
    allergies TEXT,
    chronic_conditions TEXT,
    emergency_notes TEXT,
    preferred_language VARCHAR(32) DEFAULT 'en',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE patient_service.symptom_assessments (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    symptoms TEXT NOT NULL,
    age INTEGER,
    duration VARCHAR(100),
    severity VARCHAR(32) NOT NULL,
    recommended_specialist VARCHAR(100) NOT NULL,
    urgency VARCHAR(32) NOT NULL,
    possible_categories TEXT,
    guidance_summary TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
