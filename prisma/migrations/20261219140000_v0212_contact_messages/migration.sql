-- CreateTable: messages from the Contact page, read by site admins.
CREATE TABLE `contact_message` (
    `id` VARCHAR(191) NOT NULL,
    `userId` VARCHAR(191) NULL,
    `name` VARCHAR(80) NOT NULL,
    `email` VARCHAR(191) NOT NULL,
    `topic` VARCHAR(20) NOT NULL,
    `body` TEXT NOT NULL,
    `ipHash` VARCHAR(64) NULL,
    `doneAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `contact_message_doneAt_createdAt_idx`(`doneAt`, `createdAt`),
    INDEX `contact_message_ipHash_createdAt_idx`(`ipHash`, `createdAt`),
    INDEX `contact_message_userId_idx`(`userId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `contact_message` ADD CONSTRAINT `contact_message_userId_fkey` FOREIGN KEY (`userId`) REFERENCES `user`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
