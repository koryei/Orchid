/** One OpenAPI operation row: `[METHOD, path template, operationId]`. */
export type Row = readonly [method: string, path: string, operationId: string];

/** Subscription-scoped prefix. */
export const SUB = "/subscriptions/{subscriptionId}";

/** Resource-group scoped prefix shared by most DevTest Labs operations. */
export const RG = `${SUB}/resourceGroups/{resourceGroupName}`;

/** Microsoft.DevTestLab resource provider root. */
export const DTL = `${RG}/providers/Microsoft.DevTestLab`;

/** Labs collection under a resource group. */
export const LABS = `${DTL}/labs`;

/** A single lab. */
export const LAB = `${LABS}/{labName}`;
