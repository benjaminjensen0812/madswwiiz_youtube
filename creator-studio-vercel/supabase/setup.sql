BEGIN;
CREATE SCHEMA IF NOT EXISTS creator;
REVOKE ALL ON SCHEMA creator FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS creator.studio_videos (
  rowid bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  id text PRIMARY KEY, data text NOT NULL, version integer NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS creator.studio_meta (id text PRIMARY KEY, value text NOT NULL);
REVOKE ALL ON ALL TABLES IN SCHEMA creator FROM PUBLIC, anon, authenticated;
ALTER TABLE creator.studio_meta ENABLE ROW LEVEL SECURITY;
ALTER TABLE creator.studio_videos ENABLE ROW LEVEL SECURITY;
INSERT INTO creator.studio_meta(id,value) VALUES ('initialized','yes') ON CONFLICT DO NOTHING;
COMMIT;
