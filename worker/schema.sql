PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS servers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT 'Mundo principal',
  server_type TEXT NOT NULL DEFAULT 'public' CHECK (server_type IN ('public', 'private', 'test')),
  owner_user_id INTEGER REFERENCES users(id),
  invite_token_hash TEXT UNIQUE,
  max_jogadores INTEGER NOT NULL DEFAULT 500 CHECK (max_jogadores > 0),
  player_count INTEGER NOT NULL DEFAULT 0 CHECK (player_count >= 0 AND player_count <= max_jogadores),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'FULL')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  preferred_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL UNIQUE,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  password_iterations INTEGER NOT NULL DEFAULT 210000,
  active_server_id INTEGER REFERENCES servers(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

INSERT OR IGNORE INTO servers (id, code, max_jogadores, player_count, status)
VALUES (1, '#MW-001', 500, 0, 'OPEN');

CREATE TABLE IF NOT EXISTS server_memberships (
  server_id INTEGER NOT NULL REFERENCES servers(id),
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (server_id, user_id)
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS auth_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  address_hash TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS auth_attempts_recent ON auth_attempts(address_hash, normalized_name, created_at);

CREATE TABLE IF NOT EXISTS nations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id INTEGER NOT NULL REFERENCES servers(id),
  owner_user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  government TEXT NOT NULL DEFAULT 'absolute' CHECK (government IN ('absolute', 'semi_constitutional', 'parliamentary', 'presidential', 'direct')),
  treasury INTEGER NOT NULL DEFAULT 50000000 CHECK (treasury >= 0),
  research_points INTEGER NOT NULL DEFAULT 0 CHECK (research_points >= 0),
  territory_area_km2 REAL NOT NULL DEFAULT 0 CHECK (territory_area_km2 >= 0),
  territory_limit_km2 REAL NOT NULL DEFAULT 2000000 CHECK (territory_limit_km2 >= 0),
  flag_svg TEXT,
  flag_url TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (server_id, name)
);
CREATE INDEX IF NOT EXISTS nations_server ON nations(server_id);

CREATE TABLE IF NOT EXISTS nation_flags (
  token TEXT PRIMARY KEY,
  server_id INTEGER NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  content_type TEXT NOT NULL CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  image_data BLOB NOT NULL CHECK (length(image_data) BETWEEN 1 AND 1400000),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS nation_flags_nation ON nation_flags(nation_id);

CREATE TABLE IF NOT EXISTS memberships (
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL DEFAULT 'citizen' CHECK (role IN ('governor', 'prime_minister', 'president', 'citizen')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'rejected')),
  joined_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (nation_id, user_id)
);
CREATE INDEX IF NOT EXISTS memberships_user ON memberships(user_id, status);

CREATE TABLE IF NOT EXISTS provinces (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id INTEGER NOT NULL REFERENCES servers(id),
  external_code TEXT NOT NULL,
  name TEXT NOT NULL,
  geometry_json TEXT NOT NULL,
  area_km2 REAL NOT NULL CHECK (area_km2 > 0),
  nation_id INTEGER REFERENCES nations(id),
  merged_from TEXT NOT NULL DEFAULT '[]',
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (server_id, external_code)
);
CREATE INDEX IF NOT EXISTS provinces_nation ON provinces(server_id, nation_id);
CREATE INDEX IF NOT EXISTS provinces_code ON provinces(server_id, external_code);

CREATE TRIGGER IF NOT EXISTS provinces_area_before_claim
BEFORE UPDATE OF nation_id ON provinces
WHEN NEW.nation_id IS NOT NULL AND NEW.nation_id IS NOT OLD.nation_id
BEGIN
  SELECT CASE
    WHEN (SELECT server_id FROM nations WHERE id = NEW.nation_id) != NEW.server_id
    THEN RAISE(ABORT, 'province_server_mismatch')
    WHEN (SELECT territory_area_km2 + NEW.area_km2 > territory_limit_km2
          FROM nations WHERE id = NEW.nation_id)
         AND NOT EXISTS (
           SELECT 1 FROM nation_technologies nt
           JOIN technologies t ON t.id = nt.technology_id
           WHERE nt.nation_id = NEW.nation_id AND t.code = 'infinite_landmass'
         )
    THEN RAISE(ABORT, 'territory_limit_exceeded')
  END;
END;

CREATE TRIGGER IF NOT EXISTS provinces_area_after_claim
AFTER UPDATE OF nation_id ON provinces
WHEN OLD.nation_id IS NULL AND NEW.nation_id IS NOT NULL
BEGIN
  UPDATE nations SET territory_area_km2 = territory_area_km2 + NEW.area_km2 WHERE id = NEW.nation_id;
END;

CREATE TRIGGER IF NOT EXISTS provinces_area_after_transfer
AFTER UPDATE OF nation_id ON provinces
WHEN OLD.nation_id IS NOT NULL AND NEW.nation_id IS NOT NULL AND OLD.nation_id != NEW.nation_id
BEGIN
  UPDATE nations SET territory_area_km2 = MAX(0, territory_area_km2 - OLD.area_km2) WHERE id = OLD.nation_id;
  UPDATE nations SET territory_area_km2 = territory_area_km2 + NEW.area_km2 WHERE id = NEW.nation_id;
END;

CREATE TRIGGER IF NOT EXISTS provinces_area_after_release
AFTER UPDATE OF nation_id ON provinces
WHEN OLD.nation_id IS NOT NULL AND NEW.nation_id IS NULL
BEGIN
  UPDATE nations SET territory_area_km2 = MAX(0, territory_area_km2 - OLD.area_km2) WHERE id = OLD.nation_id;
END;

CREATE TABLE IF NOT EXISTS technologies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  cost INTEGER NOT NULL CHECK (cost >= 0),
  research_cost INTEGER NOT NULL DEFAULT 0 CHECK (research_cost >= 0),
  prerequisite_code TEXT REFERENCES technologies(code)
);

INSERT OR IGNORE INTO technologies (code, name, description, cost, research_cost, prerequisite_code) VALUES
  ('agriculture', 'Agriculture', 'Improves daily income and research output.', 5000000, 10, NULL),
  ('industry', 'Industry', 'Improves factory income and unlocks advanced buildings.', 15000000, 25, 'agriculture'),
  ('logistics', 'Logistics', 'Improves division movement and supply.', 20000000, 35, 'industry'),
  ('fortification', 'Fortification', 'Improves defensive strength and province protection.', 25000000, 40, 'industry'),
  ('advanced_medicine', 'Advanced Medicine', 'Improves division health.', 30000000, 50, 'agriculture'),
  ('infinite_landmass', 'Infinite Landmass', 'Removes the 2,000,000 km² nation territory limit.', 100000000, 100, 'logistics');

CREATE TABLE IF NOT EXISTS nation_technologies (
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  technology_id INTEGER NOT NULL REFERENCES technologies(id),
  researched_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (nation_id, technology_id)
);

CREATE TABLE IF NOT EXISTS buildings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  province_id INTEGER NOT NULL REFERENCES provinces(id),
  kind TEXT NOT NULL CHECK (kind IN ('factory', 'laboratory', 'barracks', 'fortification')),
  level INTEGER NOT NULL DEFAULT 1 CHECK (level > 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS treasury_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  actor_user_id INTEGER REFERENCES users(id),
  amount INTEGER NOT NULL CHECK (amount != 0),
  reason TEXT NOT NULL,
  reference TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (nation_id, reference)
);

CREATE TRIGGER IF NOT EXISTS ledger_balance_before_insert
BEFORE INSERT ON treasury_ledger
BEGIN
  SELECT CASE WHEN (SELECT treasury + NEW.amount FROM nations WHERE id = NEW.nation_id) < 0
    THEN RAISE(ABORT, 'insufficient_treasury') END;
END;

CREATE TABLE IF NOT EXISTS science_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK (amount != 0),
  reason TEXT NOT NULL,
  reference TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (nation_id, reference)
);
CREATE TRIGGER IF NOT EXISTS science_balance_before_insert
BEFORE INSERT ON science_ledger
BEGIN
  SELECT CASE WHEN (SELECT research_points + NEW.amount FROM nations WHERE id = NEW.nation_id) < 0
    THEN RAISE(ABORT, 'insufficient_research_points') END;
END;
CREATE TRIGGER IF NOT EXISTS science_balance_after_insert
AFTER INSERT ON science_ledger
BEGIN
  UPDATE nations SET research_points = research_points + NEW.amount WHERE id = NEW.nation_id;
END;

CREATE TRIGGER IF NOT EXISTS ledger_balance_after_insert
AFTER INSERT ON treasury_ledger
BEGIN
  UPDATE nations SET treasury = treasury + NEW.amount WHERE id = NEW.nation_id;
END;

CREATE TABLE IF NOT EXISTS elections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  office TEXT NOT NULL CHECK (office IN ('prime_minister', 'president')),
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_by INTEGER NOT NULL REFERENCES users(id),
  winner_user_id INTEGER REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  closed_at TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS one_open_election_per_office
ON elections(nation_id, office) WHERE status = 'open';
CREATE TABLE IF NOT EXISTS office_terms (
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  office TEXT NOT NULL CHECK (office IN ('prime_minister', 'president')),
  holder_user_id INTEGER NOT NULL REFERENCES users(id),
  starts_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  ends_at TEXT NOT NULL,
  PRIMARY KEY (nation_id, office)
);
CREATE TABLE IF NOT EXISTS election_candidates (
  election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  PRIMARY KEY (election_id, user_id)
);
CREATE TABLE IF NOT EXISTS election_votes (
  election_id INTEGER NOT NULL REFERENCES elections(id) ON DELETE CASCADE,
  voter_user_id INTEGER NOT NULL REFERENCES users(id),
  candidate_user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (election_id, voter_user_id)
);

CREATE TABLE IF NOT EXISTS government_resolutions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  creator_user_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('declare_war', 'spend_treasury', 'build')),
  payload_json TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'approved', 'rejected')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE TABLE IF NOT EXISTS resolution_votes (
  resolution_id INTEGER NOT NULL REFERENCES government_resolutions(id) ON DELETE CASCADE,
  voter_user_id INTEGER NOT NULL REFERENCES users(id),
  approve INTEGER NOT NULL CHECK (approve IN (0, 1)),
  PRIMARY KEY (resolution_id, voter_user_id)
);

CREATE TABLE IF NOT EXISTS no_confidence_votes (
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  voter_user_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (nation_id, voter_user_id)
);

CREATE TABLE IF NOT EXISTS factions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  leader_user_id INTEGER NOT NULL REFERENCES users(id),
  manifesto TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'organizing' CHECK (status IN ('organizing', 'successful', 'failed')),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE TABLE IF NOT EXISTS faction_members (
  faction_id INTEGER NOT NULL REFERENCES factions(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  supported_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  PRIMARY KEY (faction_id, user_id)
);

CREATE TABLE IF NOT EXISTS divisions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nation_id INTEGER NOT NULL REFERENCES nations(id) ON DELETE CASCADE,
  province_id INTEGER NOT NULL REFERENCES provinces(id),
  owner_user_id INTEGER NOT NULL REFERENCES users(id),
  name TEXT NOT NULL,
  hp INTEGER NOT NULL DEFAULT 100 CHECK (hp BETWEEN 0 AND max_hp),
  max_hp INTEGER NOT NULL DEFAULT 100 CHECK (max_hp BETWEEN 1 AND 1000),
  attack INTEGER NOT NULL DEFAULT 10 CHECK (attack >= 0),
  defense INTEGER NOT NULL DEFAULT 10 CHECK (defense >= 0),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS wars (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id INTEGER NOT NULL REFERENCES servers(id),
  attacker_nation_id INTEGER NOT NULL REFERENCES nations(id),
  defender_nation_id INTEGER NOT NULL REFERENCES nations(id),
  casus_belli TEXT NOT NULL,
  judge_reasoning TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'attacker_won', 'defender_won', 'cancelled')),
  next_turn_user_id INTEGER NOT NULL REFERENCES users(id),
  turn_number INTEGER NOT NULL DEFAULT 0 CHECK (turn_number >= 0),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  CHECK (attacker_nation_id != defender_nation_id)
);
CREATE TABLE IF NOT EXISTS war_turns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  war_id INTEGER NOT NULL REFERENCES wars(id) ON DELETE CASCADE,
  actor_user_id INTEGER NOT NULL REFERENCES users(id),
  division_id INTEGER NOT NULL REFERENCES divisions(id),
  action TEXT NOT NULL CHECK (action IN ('move', 'attack')),
  target_province_id INTEGER NOT NULL REFERENCES provinces(id),
  result_json TEXT NOT NULL,
  turn_number INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE (war_id, turn_number)
);
CREATE TRIGGER IF NOT EXISTS war_turn_before_insert
BEFORE INSERT ON war_turns
BEGIN
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM wars w WHERE w.id = NEW.war_id AND w.status IN ('active', 'attacker_won', 'defender_won')
      AND w.turn_number = NEW.turn_number AND w.next_turn_user_id != NEW.actor_user_id
  ) THEN RAISE(ABORT, 'war_turn_already_advanced') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM divisions d JOIN wars w ON w.id = NEW.war_id
    WHERE d.id = NEW.division_id
      AND d.nation_id IN (w.attacker_nation_id, w.defender_nation_id) AND d.active = 1
  ) THEN RAISE(ABORT, 'war_division_not_commanded') END;
  SELECT CASE WHEN NOT EXISTS (
    SELECT 1 FROM divisions d JOIN memberships m
      ON m.nation_id = d.nation_id AND m.user_id = NEW.actor_user_id AND m.status = 'active'
    WHERE d.id = NEW.division_id
  ) THEN RAISE(ABORT, 'war_actor_not_member') END;
END;

CREATE TABLE IF NOT EXISTS audit_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  server_id INTEGER REFERENCES servers(id),
  actor_user_id INTEGER REFERENCES users(id),
  nation_id INTEGER REFERENCES nations(id),
  action TEXT NOT NULL,
  details_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);
CREATE INDEX IF NOT EXISTS audit_log_recent ON audit_log(server_id, created_at);
