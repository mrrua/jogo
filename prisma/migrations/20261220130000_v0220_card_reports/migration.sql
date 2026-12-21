-- CreateTable: reports on public player cards.
CREATE TABLE `player_card_report` (
    `id` VARCHAR(191) NOT NULL,
    `memberId` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(40) NOT NULL,
    `details` VARCHAR(500) NULL,
    `reporterHash` VARCHAR(64) NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `reviewedAt` DATETIME(3) NULL,

    INDEX `player_card_report_memberId_idx`(`memberId`),
    INDEX `player_card_report_reviewedAt_idx`(`reviewedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `player_card_report` ADD CONSTRAINT `player_card_report_memberId_fkey` FOREIGN KEY (`memberId`) REFERENCES `family_member`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;
