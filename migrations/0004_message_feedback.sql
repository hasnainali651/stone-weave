-- migrations/0004_message_feedback.sql
CREATE TABLE IF NOT EXISTS message_feedback (
  message_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  project_id TEXT NOT NULL,
  feedback TEXT NOT NULL CHECK (feedback IN ('like', 'dislike')),
  model TEXT,
  had_tools INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (message_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_message_feedback_project_user
  ON message_feedback(project_id, user_id);
