-- AlterTable
ALTER TABLE "Site" ADD COLUMN     "firstPublishedAt" TIMESTAMP(3),
ADD COLUMN     "published" JSONB,
ADD COLUMN     "publishedAt" TIMESTAMP(3),
ADD COLUMN     "publishedHtml" TEXT,
ADD COLUMN     "slug" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Site_slug_key" ON "Site"("slug");

