-- Notes may be 1,000 characters and some browsers send a long user agent;
-- both columns stopped at 191. Nothing stored is changed.
ALTER TABLE `session` MODIFY `userAgent` TEXT NULL;
ALTER TABLE `game_session` MODIFY `notes` TEXT NULL;
