-- migrations/0001_messages.sql
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  project_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'system')),
  content TEXT NOT NULL,            -- conversational text ONLY, no raw <file> dumps
  model TEXT,
  version_number INTEGER,           -- links to the R2 build version, if this message produced one
  changed_files TEXT,               -- JSON array of relative paths, e.g. '["src/App.tsx"]'
  created_at INTEGER NOT NULL,
  mode TEXT,                        -- chat mode ('agent', 'plan', 'ask')
  images TEXT                       -- JSON array of image attachments if any
);

CREATE INDEX IF NOT EXISTS idx_messages_project_time ON messages(project_id, created_at);
