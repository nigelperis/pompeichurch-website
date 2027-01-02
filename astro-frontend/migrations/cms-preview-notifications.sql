CREATE TABLE IF NOT EXISTS preview_publications (
  item TEXT PRIMARY KEY,
  seen_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS preview_delivery (
  item TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email','push')),
  state TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  changed INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(item,channel)
);
CREATE TABLE IF NOT EXISTS preview_device (
  id INTEGER PRIMARY KEY CHECK(id=1),
  subscription TEXT NOT NULL,
  enrolled INTEGER NOT NULL DEFAULT (unixepoch())
);
