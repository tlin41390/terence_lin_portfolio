/*
  Warnings:

  - You are about to drop the column `name` on the `Comment` table. All the data in the column will be lost.
  - You are about to drop the column `email` on the `ContactSubmission` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `ContactSubmission` table. All the data in the column will be lost.
  - You are about to drop the column `name` on the `GuestbookEntry` table. All the data in the column will be lost.
  - Added the required column `visitorId` to the `Comment` table without a default value. This is not possible if the table is not empty.
  - Added the required column `visitorId` to the `ContactSubmission` table without a default value. This is not possible if the table is not empty.
  - Added the required column `visitorId` to the `GuestbookEntry` table without a default value. This is not possible if the table is not empty.
  - Added the required column `authorId` to the `Project` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Comment" DROP COLUMN "name",
ADD COLUMN     "visitorId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "ContactSubmission" DROP COLUMN "email",
DROP COLUMN "name",
ADD COLUMN     "visitorId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "GuestbookEntry" DROP COLUMN "name",
ADD COLUMN     "visitorId" TEXT NOT NULL;

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "authorId" TEXT NOT NULL;

-- CreateTable
CREATE TABLE "Visitor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT,

    CONSTRAINT "Visitor_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Visitor_name_key" ON "Visitor"("name");

-- CreateIndex
CREATE INDEX "Comment_visitorId_idx" ON "Comment"("visitorId");

-- CreateIndex
CREATE INDEX "ContactSubmission_visitorId_idx" ON "ContactSubmission"("visitorId");

-- CreateIndex
CREATE INDEX "GuestbookEntry_visitorId_idx" ON "GuestbookEntry"("visitorId");

-- CreateIndex
CREATE INDEX "Project_authorId_idx" ON "Project"("authorId");

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "Visitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuestbookEntry" ADD CONSTRAINT "GuestbookEntry_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "Visitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContactSubmission" ADD CONSTRAINT "ContactSubmission_visitorId_fkey" FOREIGN KEY ("visitorId") REFERENCES "Visitor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "Author"("id") ON DELETE CASCADE ON UPDATE CASCADE;
