-- Remove all manually seeded and sample/dummy records while preserving schemas and real user accounts.
-- Safe to run against Supabase PostgreSQL or any SmartCare PostgreSQL database.

DELETE FROM caretaker_service.sos_alerts
WHERE patient_user_id IN (
    SELECT id FROM user_service.users
    WHERE LOWER(email) IN (
        'arun@smartcare.health',
        'dr.kavya@smartcare.health',
        'dr.rohan@smartcare.health',
        'dr.vikram@smartcare.health',
        'meera.caregiver@smartcare.health',
        'arjun.caregiver@smartcare.health',
        'admin@smartcare.health'
    )
    OR LOWER(email) LIKE '%@smartcare.example.test'
);

DELETE FROM caretaker_service.caregivers
WHERE patient_user_id IN (
    SELECT id FROM user_service.users
    WHERE LOWER(email) IN (
        'arun@smartcare.health',
        'dr.kavya@smartcare.health',
        'dr.rohan@smartcare.health',
        'dr.vikram@smartcare.health',
        'meera.caregiver@smartcare.health',
        'arjun.caregiver@smartcare.health',
        'admin@smartcare.health'
    )
    OR LOWER(email) LIKE '%@smartcare.example.test'
);

DELETE FROM health_service.meal_logs
WHERE user_id IN (
    SELECT id FROM user_service.users
    WHERE LOWER(email) IN (
        'arun@smartcare.health',
        'dr.kavya@smartcare.health',
        'dr.rohan@smartcare.health',
        'dr.vikram@smartcare.health',
        'meera.caregiver@smartcare.health',
        'arjun.caregiver@smartcare.health',
        'admin@smartcare.health'
    )
    OR LOWER(email) LIKE '%@smartcare.example.test'
);

DELETE FROM patient_service.symptom_assessments
WHERE user_id IN (
    SELECT id FROM user_service.users
    WHERE LOWER(email) IN (
        'arun@smartcare.health',
        'dr.kavya@smartcare.health',
        'dr.rohan@smartcare.health',
        'dr.vikram@smartcare.health',
        'meera.caregiver@smartcare.health',
        'arjun.caregiver@smartcare.health',
        'admin@smartcare.health'
    )
    OR LOWER(email) LIKE '%@smartcare.example.test'
);

DELETE FROM patient_service.patient_profiles
WHERE user_id IN (
    SELECT id FROM user_service.users
    WHERE LOWER(email) IN (
        'arun@smartcare.health',
        'dr.kavya@smartcare.health',
        'dr.rohan@smartcare.health',
        'dr.vikram@smartcare.health',
        'meera.caregiver@smartcare.health',
        'arjun.caregiver@smartcare.health',
        'admin@smartcare.health'
    )
    OR LOWER(email) LIKE '%@smartcare.example.test'
);

DELETE FROM user_service.users
WHERE LOWER(email) IN (
    'arun@smartcare.health',
    'dr.kavya@smartcare.health',
    'dr.rohan@smartcare.health',
    'dr.vikram@smartcare.health',
    'meera.caregiver@smartcare.health',
    'arjun.caregiver@smartcare.health',
    'admin@smartcare.health'
)
OR LOWER(email) LIKE '%@smartcare.example.test';

DELETE FROM hospital_service.doctors
WHERE hospital_id IN (
    SELECT id FROM hospital_service.hospitals
    WHERE name IN (
        'ClearView Multispecialty Hospital',
        'Aurora Care & Trauma Center',
        'Serenity Skin & ENT Institute',
        'Lifeline Community Medical Center'
    )
);

DELETE FROM hospital_service.hospitals
WHERE name IN (
    'ClearView Multispecialty Hospital',
    'Aurora Care & Trauma Center',
    'Serenity Skin & ENT Institute',
    'Lifeline Community Medical Center'
);
