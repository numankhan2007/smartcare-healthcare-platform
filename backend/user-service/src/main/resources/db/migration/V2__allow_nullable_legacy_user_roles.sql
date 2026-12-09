-- Older bootstrap SQL made role NOT NULL even though the entity allows null
-- for legacy rows. This forward-only relaxation preserves all existing values.
ALTER TABLE user_service.users
    ALTER COLUMN role DROP NOT NULL;
