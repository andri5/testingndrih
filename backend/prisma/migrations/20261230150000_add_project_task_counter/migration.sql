-- Per-project task numbering: APP-1, APP-2, ... (instead of a global BUG-style autoincrement)
ALTER TABLE "projects" ADD COLUMN "taskCounter" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "tasks" ADD COLUMN "projectNumber" INTEGER;
