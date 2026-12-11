import { BUILD_ROWS } from "./build";
import type { OperationRow } from "./types";

/** Every CodeBuild operation, in specification order. */
export const OPERATION_ROWS: readonly OperationRow[] = [...BUILD_ROWS];

/** Every operation id of the API. */
export const OPERATION_IDS: readonly string[] = OPERATION_ROWS.map((row) => row[0]);
