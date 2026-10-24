-- Bestehende Instanzen: Das älteste Konto betreut die Instanz (Vorgabe V5),
-- solange es noch keine Betreuung gibt.
UPDATE "users"
SET "role" = 'admin'
WHERE "id" = (SELECT "id" FROM "users" ORDER BY "created_at" ASC LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM "users" WHERE "role" = 'admin');
