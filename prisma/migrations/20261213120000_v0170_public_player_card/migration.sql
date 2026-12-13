-- AlterTable
ALTER TABLE `family_member` ADD COLUMN `publicProfile` BOOLEAN NOT NULL DEFAULT false,
    ADD COLUMN `publicShowFavourites` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `publicShowRival` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `publicShowSkill` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `publicShowWinRate` BOOLEAN NOT NULL DEFAULT true,
    ADD COLUMN `publicUsername` VARCHAR(24) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `family_member_publicUsername_key` ON `family_member`(`publicUsername`);

