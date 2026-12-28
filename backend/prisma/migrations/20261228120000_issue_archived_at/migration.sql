-- Bug archive flag: closed bugs can be archived so the board/list stays lean
ALTER TABLE "issues" ADD COLUMN "archivedAt" TIMESTAMP(3);

CREATE INDEX "issues_archivedAt_idx" ON "issues"("archivedAt");
