# Database migrations

Each Java data service owns one PostgreSQL schema and keeps its versioned SQL in
`backend/<service>/src/main/resources/db/migration/`. New databases start with
empty application schemas and separate `*_migrations` schemas from
`database/01_init_schemas.sql`; Flyway creates the tables, and Hibernate runs
with `ddl-auto=validate`. Flyway history is stored in the separate migrations
schema so runtime service roles cannot alter migration records.

## Database roles

Each service has two independent logins. The runtime role can use only its own
application schema and has `SELECT`, `INSERT`, `UPDATE`, and `DELETE` access to
its application tables and sequences. It has no privileges on the service's
`*_migrations` schema. The separate `smartcare_<service>_migrator` role owns
those schemas and runs Flyway. `database/02_create_service_roles.sh` grants
runtime access to current tables and sets default privileges for future
application tables created by that migrator; these defaults do not apply to
Flyway history in the migrations schema.

The role creation script is a PostgreSQL initialization script and runs
automatically only for a fresh Compose database. It can also provision an
externally managed database when run by an authorized database administrator,
provided the service schemas have been created first and the platform permits
role creation. Set `POSTGRES_USER` and `POSTGRES_DB` for the admin connection
and provide the ten passwords through the environment/secret manager. The
script grants CONNECT on the currently connected database, so its name does not
have to be `smartcare`.

For an existing volume, take a verified backup, create any missing
`*_migrations` schemas, and review the ownership changes before applying the
role script in a maintenance window. It transfers existing application tables
and sequences to their migrators to support forward-only migrations. Managed
database platforms that prohibit role creation require equivalent provisioning
by the provider's administrative workflow. The script is not a schema/data
reconciliation or rollback tool.

## Existing PostgreSQL volumes

The former bootstrap created tables but did not record a Flyway history. The
new migrations must not be started against those non-empty schemas until each
schema has been reviewed and baselined. The application does not set
`baselineOnMigrate`, so Flyway fails closed when it finds an untracked schema.

For each service, an operator must:

1. Take a verified backup and confirm that a restore can be read.
2. Compare the live schema (`pg_dump --schema-only --schema=<schema>`) with the
   service's `V1__*.sql` migration. Resolve every difference before proceeding;
   do not baseline a schema whose tables or constraints do not match.
3. Using the approved migration identity, run Flyway `baseline` for that service
   with `schemas` set to `<service>,<service>_migrations`, `defaultSchema` set
   to `<service>_migrations`, and `baselineVersion=1`.
   Supply credentials through the Flyway environment or secrets manager, not
   command-line password arguments.
4. Run Flyway `migrate`, then start the service and confirm Hibernate schema
   validation succeeds. User Service also applies V2 to relax the legacy role
   nullability constraint without deleting or rewriting user data.
5. Record the backup, schema comparison, baseline output, migration result, and
   rollback decision in the deployment change record.

Do not enable automatic baseline on startup, run baseline against a fresh empty
schema, or treat copying the old bootstrap tables as proof that production
matches the migrations. Until a production snapshot has been compared and
baselined, production rollout is not migration-ready.

## Test databases

The `test` profile uses H2 by default and applies the same service migrations.
It never reads the ordinary `DB_URL`; a disposable PostgreSQL test database can
be selected explicitly with `TEST_DB_URL`, `TEST_DB_USERNAME`, and
`TEST_DB_PASSWORD`. Production credentials must never be supplied to tests.
