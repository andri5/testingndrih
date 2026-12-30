-- Bug board (Jira-style): human key BUG-<number>, column rank, assignee, labels
ALTER TABLE "issues" ADD COLUMN "number" SERIAL NOT NULL;
ALTER TABLE "issues" ADD COLUMN "position" DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE "issues" ADD COLUMN "assigneeId" TEXT;
ALTER TABLE "issues" ADD COLUMN "tags" TEXT[] DEFAULT ARRAY[]::TEXT[];

CREATE UNIQUE INDEX "issues_number_key" ON "issues"("number");

CREATE INDEX "issues_assigneeId_idx" ON "issues"("assigneeId");

CREATE INDEX "issues_status_position_idx" ON "issues"("status", "position");

ALTER TABLE "issues" ADD CONSTRAINT "issues_assigneeId_fkey" FOREIGN KEY ("assigneeId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
