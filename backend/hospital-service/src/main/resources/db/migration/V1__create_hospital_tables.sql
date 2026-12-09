CREATE TABLE hospital_service.hospitals (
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

CREATE TABLE hospital_service.doctors (
    id BIGSERIAL PRIMARY KEY,
    hospital_id BIGINT NOT NULL
        REFERENCES hospital_service.hospitals(id) ON DELETE CASCADE,
    full_name VARCHAR(120) NOT NULL,
    specialization VARCHAR(100) NOT NULL,
    qualification VARCHAR(160) NOT NULL,
    experience_years INTEGER NOT NULL,
    rating DOUBLE PRECISION NOT NULL DEFAULT 4.6,
    consultation_fee INTEGER NOT NULL DEFAULT 500,
    availability_hours VARCHAR(120) NOT NULL,
    teleconsult_available BOOLEAN NOT NULL DEFAULT TRUE
);
