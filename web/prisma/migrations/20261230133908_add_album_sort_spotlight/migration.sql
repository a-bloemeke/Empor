-- AlterTable
ALTER TABLE "PhotoAlbum" ADD COLUMN     "sortOrder" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "spotlighted" BOOLEAN NOT NULL DEFAULT false;
