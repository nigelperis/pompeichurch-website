-- Run after cms-preview-notifications.sql on the CMS preview D1 only.
CREATE TABLE IF NOT EXISTS preview_subscribers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  endpoint TEXT NOT NULL UNIQUE,
  subscription TEXT NOT NULL,
  enrolled INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE TABLE IF NOT EXISTS preview_outbox (
  item TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('email','push')),
  recipient INTEGER NOT NULL,
  state TEXT NOT NULL DEFAULT 'pending',
  attempts INTEGER NOT NULL DEFAULT 0,
  changed INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY(item,channel,recipient),
  CHECK ((channel='email' AND recipient=0) OR (channel='push' AND recipient>0))
);
CREATE TRIGGER IF NOT EXISTS preview_cancel_removed
AFTER DELETE ON preview_subscribers BEGIN
  UPDATE preview_outbox SET state='expired',changed=unixepoch()
  WHERE recipient=OLD.id AND channel='push' AND state IN ('pending','sending');
END;
-- The marker prevents a repeated migration from restoring an unsubscribed browser.
INSERT OR IGNORE INTO preview_subscribers(id,endpoint,subscription,enrolled)
SELECT id,json_extract(subscription,'$.endpoint'),subscription,enrolled FROM preview_device
WHERE NOT EXISTS (SELECT 1 FROM preview_publications WHERE item='@multi-device');
INSERT OR IGNORE INTO preview_outbox(item,channel,recipient,state,attempts,changed)
SELECT item,channel,CASE channel WHEN 'email' THEN 0 ELSE 1 END,state,attempts,changed
FROM preview_delivery WHERE NOT EXISTS (SELECT 1 FROM preview_publications WHERE item='@multi-device');
INSERT OR IGNORE INTO preview_publications(item) VALUES('@multi-device');
