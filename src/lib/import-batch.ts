/**
 * Imported games carry "import:<batch>:<row>" as their clientRequestId, so a
 * whole import can be found and undone. Play's own ids never contain a colon.
 * The batch starts with the time it ran, in base 36.
 */
const PREFIX = "import:";

export const newImportBatch = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const isImportBatch = (batch: string) => /^[0-9a-z]+-[0-9a-z]+$/.test(batch);

export const importRequestId = (batch: string, row: number) => `${PREFIX}${batch}:${row}`;

export const importBatchPrefix = (batch: string) => `${PREFIX}${batch}:`;

export const importedAt = (batch: string) => new Date(parseInt(batch.split("-")[0]!, 36));

export const ANY_IMPORT_PREFIX = PREFIX;
