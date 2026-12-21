CREATE TABLE IF NOT EXISTS orders (
 id TEXT PRIMARY KEY,
 token_hash TEXT NOT NULL,
 created INTEGER NOT NULL,
 payload TEXT NOT NULL,
 status TEXT NOT NULL CHECK(status IN ('new','accepted','ready','done','rejected'))
);
CREATE INDEX IF NOT EXISTS orders_created_idx ON orders(created);
CREATE TABLE IF NOT EXISTS rate_limits (
 bucket TEXT PRIMARY KEY,
 expires INTEGER NOT NULL,
 count INTEGER NOT NULL
);
