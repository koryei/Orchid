import { SDK_ENDPOINTS } from "./routes";

/** Operation ids of the SDK, in route-table order. */
export const OPERATION_IDS: readonly string[] = SDK_ENDPOINTS.map((entry) => entry.operationId);
