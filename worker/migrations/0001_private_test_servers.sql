ALTER TABLE servers ADD COLUMN name TEXT NOT NULL DEFAULT 'Mundo principal';
ALTER TABLE servers ADD COLUMN server_type TEXT NOT NULL DEFAULT 'public'
  CHECK (server_type IN ('public', 'private', 'test'));
ALTER TABLE servers ADD COLUMN owner_user_id INTEGER REFERENCES users(id);
ALTER TABLE servers ADD COLUMN invite_token_hash TEXT;
CREATE UNIQUE INDEX servers_invite_token ON servers(invite_token_hash);

UPDATE servers SET name = code WHERE name = 'Mundo principal';
