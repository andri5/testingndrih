-- AlterTable
ALTER TABLE "test_run_items" ADD COLUMN "attemptCount" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "test_run_items" ADD COLUMN "lastRetestAt" TIMESTAMP(3);
