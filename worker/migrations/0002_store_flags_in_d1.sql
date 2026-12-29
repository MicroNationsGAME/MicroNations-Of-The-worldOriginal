CREATE TABLE IF NOT EXISTS nation_flags (
  token TEXT PRIMARY KEY,
  server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  image_data BLOB NOT NULL CHECK (length(image_data) BETWEEN 1 AND 1400000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS nation_flags_nation ON nation_flags(nation_id);
