// Resolved per platform by legacy.native.ts / legacy.web.ts.
import type { LegacyHistoryEntry, Sm2ProgressRow } from "@dansk/core";
export interface LegacyData { progress: Sm2ProgressRow[]; history: LegacyHistoryEntry[] }
/** What the 2.x app left on this device, read only; empty when there is nothing. */
export declare function readLegacy(): Promise<LegacyData>;
