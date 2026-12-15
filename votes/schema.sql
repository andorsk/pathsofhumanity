-- One row per browser per decision; one row per browser for the two world questions.
CREATE TABLE IF NOT EXISTS answers (voter TEXT NOT NULL, k TEXT NOT NULL, i INTEGER NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (voter, k));
CREATE TABLE IF NOT EXISTS worlds (voter TEXT PRIMARY KEY, expect TEXT, want TEXT, at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS answers_k ON answers (k, i);
