/**
 * One OpenAPI operation row: [METHOD, path template, operationId].
 *
 * The table is intentionally compact so the whole endpoint manifest is a few
 * kilobytes before gzip and the SDK bundle stays far below the size budget.
 */
export type Row = readonly [method: string, path: string, operationId: string];
