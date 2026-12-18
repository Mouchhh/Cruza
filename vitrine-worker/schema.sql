CREATE TABLE IF NOT EXISTS quote_requests (
  id TEXT PRIMARY KEY,
  submitted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  club TEXT NOT NULL,
  contact TEXT NOT NULL,
  email TEXT NOT NULL,
  coaches INTEGER NOT NULL CHECK (coaches BETWEEN 1 AND 200),
  profile TEXT NOT NULL DEFAULT 'club' CHECK ((profile = 'club' AND coaches >= 3) OR (profile = 'educateur' AND coaches = 1)),
  channel TEXT NOT NULL DEFAULT 'vitrine',
  preferred_contact TEXT NOT NULL DEFAULT 'email',
  phone TEXT,
  logo TEXT
);
CREATE INDEX IF NOT EXISTS quote_requests_date ON quote_requests(submitted_at DESC);

CREATE TABLE IF NOT EXISTS crm_workspace (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  revision INTEGER NOT NULL,
  payload TEXT NOT NULL
);
INSERT OR IGNORE INTO crm_workspace VALUES (1, 0, '{"clubs":[],"docs":[],"seq":0}');
