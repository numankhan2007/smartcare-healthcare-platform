#!/usr/bin/env bash
set -euo pipefail

: "${USER_SERVICE_DB_PASSWORD:?USER_SERVICE_DB_PASSWORD is required}"
: "${PATIENT_SERVICE_DB_PASSWORD:?PATIENT_SERVICE_DB_PASSWORD is required}"
: "${HOSPITAL_SERVICE_DB_PASSWORD:?HOSPITAL_SERVICE_DB_PASSWORD is required}"
: "${CARETAKER_SERVICE_DB_PASSWORD:?CARETAKER_SERVICE_DB_PASSWORD is required}"
: "${HEALTH_SERVICE_DB_PASSWORD:?HEALTH_SERVICE_DB_PASSWORD is required}"
: "${USER_SERVICE_MIGRATOR_DB_PASSWORD:?USER_SERVICE_MIGRATOR_DB_PASSWORD is required}"
: "${PATIENT_SERVICE_MIGRATOR_DB_PASSWORD:?PATIENT_SERVICE_MIGRATOR_DB_PASSWORD is required}"
: "${HOSPITAL_SERVICE_MIGRATOR_DB_PASSWORD:?HOSPITAL_SERVICE_MIGRATOR_DB_PASSWORD is required}"
: "${CARETAKER_SERVICE_MIGRATOR_DB_PASSWORD:?CARETAKER_SERVICE_MIGRATOR_DB_PASSWORD is required}"
: "${HEALTH_SERVICE_MIGRATOR_DB_PASSWORD:?HEALTH_SERVICE_MIGRATOR_DB_PASSWORD is required}"

psql --set=ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  <<'SQL'
\getenv user_service_password USER_SERVICE_DB_PASSWORD
\getenv patient_service_password PATIENT_SERVICE_DB_PASSWORD
\getenv hospital_service_password HOSPITAL_SERVICE_DB_PASSWORD
\getenv caretaker_service_password CARETAKER_SERVICE_DB_PASSWORD
\getenv health_service_password HEALTH_SERVICE_DB_PASSWORD
\getenv user_service_migrator_password USER_SERVICE_MIGRATOR_DB_PASSWORD
\getenv patient_service_migrator_password PATIENT_SERVICE_MIGRATOR_DB_PASSWORD
\getenv hospital_service_migrator_password HOSPITAL_SERVICE_MIGRATOR_DB_PASSWORD
\getenv caretaker_service_migrator_password CARETAKER_SERVICE_MIGRATOR_DB_PASSWORD
\getenv health_service_migrator_password HEALTH_SERVICE_MIGRATOR_DB_PASSWORD

SELECT format('CREATE ROLE %I LOGIN', 'smartcare_user') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_user') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_user', :'user_service_password') \gexec
SELECT format('CREATE ROLE %I LOGIN', 'smartcare_patient') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_patient') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_patient', :'patient_service_password') \gexec
SELECT format('CREATE ROLE %I LOGIN', 'smartcare_hospital') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_hospital') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_hospital', :'hospital_service_password') \gexec
SELECT format('CREATE ROLE %I LOGIN', 'smartcare_caretaker') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_caretaker') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_caretaker', :'caretaker_service_password') \gexec
SELECT format('CREATE ROLE %I LOGIN', 'smartcare_health') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_health') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_health', :'health_service_password') \gexec

SELECT format('CREATE ROLE %I LOGIN', 'smartcare_user_migrator') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_user_migrator') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_user_migrator', :'user_service_migrator_password') \gexec
SELECT format('CREATE ROLE %I LOGIN', 'smartcare_patient_migrator') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_patient_migrator') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_patient_migrator', :'patient_service_migrator_password') \gexec
SELECT format('CREATE ROLE %I LOGIN', 'smartcare_hospital_migrator') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_hospital_migrator') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_hospital_migrator', :'hospital_service_migrator_password') \gexec
SELECT format('CREATE ROLE %I LOGIN', 'smartcare_caretaker_migrator') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_caretaker_migrator') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_caretaker_migrator', :'caretaker_service_migrator_password') \gexec
SELECT format('CREATE ROLE %I LOGIN', 'smartcare_health_migrator') WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'smartcare_health_migrator') \gexec
SELECT format('ALTER ROLE %I WITH LOGIN PASSWORD %L', 'smartcare_health_migrator', :'health_service_migrator_password') \gexec

SELECT format(
    'GRANT CONNECT ON DATABASE %I TO smartcare_user, smartcare_patient, smartcare_hospital, smartcare_caretaker, smartcare_health, smartcare_user_migrator, smartcare_patient_migrator, smartcare_hospital_migrator, smartcare_caretaker_migrator, smartcare_health_migrator',
    current_database()
) \gexec

ALTER SCHEMA user_service OWNER TO smartcare_user_migrator;
ALTER SCHEMA patient_service OWNER TO smartcare_patient_migrator;
ALTER SCHEMA hospital_service OWNER TO smartcare_hospital_migrator;
ALTER SCHEMA caretaker_service OWNER TO smartcare_caretaker_migrator;
ALTER SCHEMA health_service OWNER TO smartcare_health_migrator;
ALTER SCHEMA user_service_migrations OWNER TO smartcare_user_migrator;
ALTER SCHEMA patient_service_migrations OWNER TO smartcare_patient_migrator;
ALTER SCHEMA hospital_service_migrations OWNER TO smartcare_hospital_migrator;
ALTER SCHEMA caretaker_service_migrations OWNER TO smartcare_caretaker_migrator;
ALTER SCHEMA health_service_migrations OWNER TO smartcare_health_migrator;

-- Reassign objects in pre-existing databases as well as fresh-volume reruns,
-- so the new migrator can apply forward migrations after a reviewed baseline.
DO $$
DECLARE
    service record;
    object_name text;
BEGIN
    FOR service IN
        SELECT * FROM (VALUES
            ('user_service', 'smartcare_user_migrator'),
            ('patient_service', 'smartcare_patient_migrator'),
            ('hospital_service', 'smartcare_hospital_migrator'),
            ('caretaker_service', 'smartcare_caretaker_migrator'),
            ('health_service', 'smartcare_health_migrator')
        ) AS service_schemas(schema_name, role_name)
    LOOP
        FOR object_name IN
            SELECT tablename FROM pg_tables WHERE schemaname = service.schema_name
        LOOP
            EXECUTE format('ALTER TABLE %I.%I OWNER TO %I', service.schema_name, object_name, service.role_name);
        END LOOP;
        FOR object_name IN
            SELECT sequencename FROM pg_sequences WHERE schemaname = service.schema_name
        LOOP
            EXECUTE format('ALTER SEQUENCE %I.%I OWNER TO %I', service.schema_name, object_name, service.role_name);
        END LOOP;
    END LOOP;
END
$$;

GRANT USAGE ON SCHEMA user_service TO smartcare_user;
GRANT USAGE ON SCHEMA patient_service TO smartcare_patient;
GRANT USAGE ON SCHEMA hospital_service TO smartcare_hospital;
GRANT USAGE ON SCHEMA caretaker_service TO smartcare_caretaker;
GRANT USAGE ON SCHEMA health_service TO smartcare_health;

GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA user_service TO smartcare_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA patient_service TO smartcare_patient;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA hospital_service TO smartcare_hospital;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA caretaker_service TO smartcare_caretaker;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA health_service TO smartcare_health;

GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA user_service TO smartcare_user;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA patient_service TO smartcare_patient;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA hospital_service TO smartcare_hospital;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA caretaker_service TO smartcare_caretaker;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA health_service TO smartcare_health;

-- Future application tables/sequences belong to the migrator and get only the
-- runtime permissions required by their service. Flyway history is created in
-- each isolated *_migrations schema and receives no runtime-role privileges.
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_user_migrator IN SCHEMA user_service
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO smartcare_user;
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_patient_migrator IN SCHEMA patient_service
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO smartcare_patient;
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_hospital_migrator IN SCHEMA hospital_service
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO smartcare_hospital;
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_caretaker_migrator IN SCHEMA caretaker_service
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO smartcare_caretaker;
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_health_migrator IN SCHEMA health_service
    GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO smartcare_health;

ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_user_migrator IN SCHEMA user_service
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO smartcare_user;
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_patient_migrator IN SCHEMA patient_service
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO smartcare_patient;
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_hospital_migrator IN SCHEMA hospital_service
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO smartcare_hospital;
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_caretaker_migrator IN SCHEMA caretaker_service
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO smartcare_caretaker;
ALTER DEFAULT PRIVILEGES FOR ROLE smartcare_health_migrator IN SCHEMA health_service
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO smartcare_health;
SQL
