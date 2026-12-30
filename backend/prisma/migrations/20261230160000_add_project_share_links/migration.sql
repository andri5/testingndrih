-- Public share links for a project's read-only kanban board (report view)
CREATE TABLE "project_share_links" (
    "id" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "prefix" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lastAccessedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "projectId" TEXT NOT NULL,
    "createdByUserId" TEXT NOT NULL,

    CONSTRAINT "project_share_links_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_share_links_tokenHash_key" ON "project_share_links"("tokenHash");
CREATE INDEX "project_share_links_projectId_idx" ON "project_share_links"("projectId");
CREATE INDEX "project_share_links_createdByUserId_idx" ON "project_share_links"("createdByUserId");

ALTER TABLE "project_share_links" ADD CONSTRAINT "project_share_links_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_share_links" ADD CONSTRAINT "project_share_links_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
