-- Custom migration: trigram matching (pg_trgm) for the species list's fuzzy, typo-tolerant search.
-- It's a trusted extension, so the database owner can enable it without superuser rights.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
