-- AlterTable: id of the form that recorded a game, so a retry can't save it twice.
ALTER TABLE `game_session` ADD COLUMN `clientRequestId` VARCHAR(64) NULL;

-- CreateIndex
CREATE UNIQUE INDEX `game_session_familyId_clientRequestId_key` ON `game_session`(`familyId`, `clientRequestId`);
