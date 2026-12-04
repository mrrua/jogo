-- Guests
ALTER TABLE `family_member` ADD COLUMN `isGuest` BOOLEAN NOT NULL DEFAULT false;

-- Session outcome mode + highlight
ALTER TABLE `game_session` ADD COLUMN `outcomeMode` VARCHAR(191) NOT NULL DEFAULT 'winner';
ALTER TABLE `game_session` ADD COLUMN `highlightNote` TEXT NULL;
ALTER TABLE `game_session` ADD COLUMN `highlightImageKey` VARCHAR(191) NULL;

-- Achievements
CREATE TABLE `achievement_unlock` (
    `id` VARCHAR(191) NOT NULL,
    `familyId` VARCHAR(191) NOT NULL,
    `familyMemberId` VARCHAR(191) NOT NULL,
    `ruleId` VARCHAR(191) NOT NULL,
    `sessionId` VARCHAR(191) NULL,
    `unlockedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `achievement_unlock_familyMemberId_ruleId_key`(`familyMemberId`, `ruleId`),
    INDEX `achievement_unlock_familyId_idx`(`familyId`),
    INDEX `achievement_unlock_sessionId_idx`(`sessionId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `achievement_unlock` ADD CONSTRAINT `achievement_unlock_familyMemberId_fkey` FOREIGN KEY (`familyMemberId`) REFERENCES `family_member`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE `achievement_unlock` ADD CONSTRAINT `achievement_unlock_sessionId_fkey` FOREIGN KEY (`sessionId`) REFERENCES `game_session`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
