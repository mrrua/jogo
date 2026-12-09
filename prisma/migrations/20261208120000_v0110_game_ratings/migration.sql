-- AlterTable
ALTER TABLE `family_member` ADD COLUMN `ratingEmailsOff` BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE `game_rating` (
    `id` VARCHAR(191) NOT NULL,
    `sessionId` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `gameId` VARCHAR(191) NOT NULL,
    `rating` INTEGER NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `game_rating_memberId_gameId_idx`(`memberId`, `gameId`),
    INDEX `game_rating_gameId_idx`(`gameId`),
    UNIQUE INDEX `game_rating_sessionId_memberId_key`(`sessionId`, `memberId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `game_rating` ADD CONSTRAINT `game_rating_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `game_session`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `game_rating` ADD CONSTRAINT `game_rating_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `family_member`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `game_rating` ADD CONSTRAINT `game_rating_gameId_fkey` FOREIGN KEY (`gameId`) REFERENCES `game`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

