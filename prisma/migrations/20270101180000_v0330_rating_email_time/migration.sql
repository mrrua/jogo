-- When a game's rating emails should go out. Empty once sent, and for every
-- game recorded before this release, so nothing old is emailed.
ALTER TABLE `game_session` ADD COLUMN `ratingEmailsAt` DATETIME(3) NULL;
CREATE INDEX `game_session_ratingEmailsAt_idx` ON `game_session`(`ratingEmailsAt`);
