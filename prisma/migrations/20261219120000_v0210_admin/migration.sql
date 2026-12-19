-- AlterTable: site admins can suspend an account.
ALTER TABLE `user` ADD COLUMN `bannedAt` DATETIME(3) NULL,
    ADD COLUMN `bannedReason` VARCHAR(200) NULL;

-- AlterTable: site admins can take a public player card down.
ALTER TABLE `family_member` ADD COLUMN `publicHiddenAt` DATETIME(3) NULL;

-- CreateTable
CREATE TABLE `admin_action` (
    `id` VARCHAR(191) NOT NULL,
    `adminUserId` VARCHAR(191) NOT NULL,
    `adminEmail` VARCHAR(191) NOT NULL,
    `action` VARCHAR(40) NOT NULL,
    `targetType` VARCHAR(20) NOT NULL,
    `targetId` VARCHAR(191) NOT NULL,
    `targetLabel` VARCHAR(200) NOT NULL,
    `detail` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `admin_action_createdAt_idx`(`createdAt`),
    INDEX `admin_action_targetType_targetId_idx`(`targetType`, `targetId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
