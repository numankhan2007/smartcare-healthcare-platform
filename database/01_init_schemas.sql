-- PostgreSQL bootstrap: create service-owned schemas only.
-- Versioned Flyway migrations create and evolve all tables and constraints.

CREATE SCHEMA IF NOT EXISTS user_service;
CREATE SCHEMA IF NOT EXISTS patient_service;
CREATE SCHEMA IF NOT EXISTS hospital_service;
CREATE SCHEMA IF NOT EXISTS caretaker_service;
CREATE SCHEMA IF NOT EXISTS health_service;

-- Flyway bookkeeping is separated from application tables so runtime roles
-- cannot alter the schema history used to validate migrations.
CREATE SCHEMA IF NOT EXISTS user_service_migrations;
CREATE SCHEMA IF NOT EXISTS patient_service_migrations;
CREATE SCHEMA IF NOT EXISTS hospital_service_migrations;
CREATE SCHEMA IF NOT EXISTS caretaker_service_migrations;
CREATE SCHEMA IF NOT EXISTS health_service_migrations;
