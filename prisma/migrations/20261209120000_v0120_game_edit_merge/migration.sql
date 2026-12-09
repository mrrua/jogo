-- AlterTable
ALTER TABLE `game` ADD COLUMN `bggId` INTEGER NULL,
    ADD COLUMN `bggRating` DOUBLE NULL,
    ADD COLUMN `bggSyncedAt` DATETIME(3) NULL,
    ADD COLUMN `bggWeight` DOUBLE NULL,
    ADD COLUMN `maxPlaytime` INTEGER NULL,
    ADD COLUMN `minAge` INTEGER NULL,
    ADD COLUMN `minPlaytime` INTEGER NULL,
    ADD COLUMN `ownerGroupId` VARCHAR(191) NULL,
    ADD COLUMN `thumbnailUrl` VARCHAR(500) NULL,
    ADD COLUMN `yearPublished` INTEGER NULL,
    MODIFY `description` TEXT NULL,
    MODIFY `imageUrl` VARCHAR(500) NULL;

-- CreateIndex
CREATE INDEX `game_ownerGroupId_idx` ON `game`(`ownerGroupId`);

-- CreateIndex
CREATE UNIQUE INDEX `game_bggId_key` ON `game`(`bggId`);

-- AddForeignKey
ALTER TABLE `game` ADD CONSTRAINT `game_ownerGroupId_fkey` FOREIGN KEY (`ownerGroupId`) REFERENCES `family`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill: each existing game belongs to the group that has played it most
-- (earliest first play breaks a tie). Games nobody has played stay unowned.
UPDATE `game` g
SET g.`ownerGroupId` = (
    SELECT s.`familyId`
    FROM `game_session` s
    WHERE s.`gameId` = g.`id`
    GROUP BY s.`familyId`
    ORDER BY COUNT(*) DESC, MIN(s.`createdAt`) ASC
    LIMIT 1
);
