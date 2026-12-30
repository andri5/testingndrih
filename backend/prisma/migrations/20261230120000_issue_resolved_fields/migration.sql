-- Bug "Resolved": developer marks the bug fixed from the public share link (QA verifies then closes)
ALTER TYPE "IssueStatus" ADD VALUE 'RESOLVED' AFTER 'IN_PROGRESS';

ALTER TABLE "issues"
  ADD COLUMN "resolvedByName" TEXT,
  ADD COLUMN "resolvedNote" TEXT,
  ADD COLUMN "resolvedAt" TIMESTAMP(3);
