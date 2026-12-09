CREATE TABLE caretaker_service.caregivers (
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

CREATE TABLE caretaker_service.sos_alerts (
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
