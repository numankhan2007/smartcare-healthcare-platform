-- ==============================================================================
-- SmartCare Healthcare Platform - PostgreSQL / Supabase Initialization Script
-- Creates isolated service schemas matching each Spring Boot microservice.
-- ==============================================================================

CREATE SCHEMA IF NOT EXISTS user_service;
CREATE SCHEMA IF NOT EXISTS patient_service;
CREATE SCHEMA IF NOT EXISTS hospital_service;
CREATE SCHEMA IF NOT EXISTS caretaker_service;
CREATE SCHEMA IF NOT EXISTS health_service;

-- Users table (user_service)
CREATE TABLE IF NOT EXISTS user_service.users (
    id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(254) NOT NULL UNIQUE,
    phone_number VARCHAR(20),
    password_hash VARCHAR(255),
    role VARCHAR(30) NOT NULL DEFAULT 'PATIENT',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Patient Profiles & Symptom/Report Logs (patient_service)
CREATE TABLE IF NOT EXISTS patient_service.patient_profiles (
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

CREATE TABLE IF NOT EXISTS patient_service.symptom_assessments (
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

-- Hospitals & Doctors (hospital_service)
CREATE TABLE IF NOT EXISTS hospital_service.hospitals (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    address VARCHAR(255) NOT NULL,
    city VARCHAR(80) NOT NULL,
    latitude DOUBLE PRECISION NOT NULL,
    longitude DOUBLE PRECISION NOT NULL,
    rating DOUBLE PRECISION NOT NULL DEFAULT 4.5,
    emergency_available BOOLEAN NOT NULL DEFAULT TRUE,
    phone VARCHAR(30) NOT NULL,
    specialties VARCHAR(500) NOT NULL
);

CREATE TABLE IF NOT EXISTS hospital_service.doctors (
    id BIGSERIAL PRIMARY KEY,
    hospital_id BIGINT NOT NULL REFERENCES hospital_service.hospitals(id) ON DELETE CASCADE,
    full_name VARCHAR(120) NOT NULL,
    specialization VARCHAR(100) NOT NULL,
    qualification VARCHAR(160) NOT NULL,
    experience_years INTEGER NOT NULL,
    rating DOUBLE PRECISION NOT NULL DEFAULT 4.6,
    consultation_fee INTEGER NOT NULL DEFAULT 500,
    availability_hours VARCHAR(120) NOT NULL,
    teleconsult_available BOOLEAN NOT NULL DEFAULT TRUE
);

-- Caregivers & SOS Alerts (caretaker_service)
CREATE TABLE IF NOT EXISTS caretaker_service.caregivers (
    id BIGSERIAL PRIMARY KEY,
    patient_user_id BIGINT NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    age INTEGER NOT NULL CHECK (age >= 15 AND age <= 75),
    relationship VARCHAR(60) NOT NULL,
    phone_number VARCHAR(20) NOT NULL,
    email VARCHAR(254),
    consent_acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
    safeguarding_notes VARCHAR(300),
    primary_contact BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS caretaker_service.sos_alerts (
    id BIGSERIAL PRIMARY KEY,
    patient_user_id BIGINT NOT NULL,
    caregiver_id BIGINT,
    caregiver_name VARCHAR(100),
    message VARCHAR(500) NOT NULL,
    location_label VARCHAR(255),
    latitude DOUBLE PRECISION,
    longitude DOUBLE PRECISION,
    status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
    triggered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

-- Diet & Calorie Logs (health_service)
CREATE TABLE IF NOT EXISTS health_service.meal_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    meal_type VARCHAR(24) NOT NULL,
    food_items VARCHAR(300) NOT NULL,
    calories INTEGER NOT NULL CHECK (calories >= 0 AND calories <= 5000),
    protein_g DOUBLE PRECISION NOT NULL DEFAULT 0,
    carbs_g DOUBLE PRECISION NOT NULL DEFAULT 0,
    fat_g DOUBLE PRECISION NOT NULL DEFAULT 0,
    fiber_g DOUBLE PRECISION NOT NULL DEFAULT 0,
    logged_date DATE NOT NULL DEFAULT CURRENT_DATE,
    notes VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
