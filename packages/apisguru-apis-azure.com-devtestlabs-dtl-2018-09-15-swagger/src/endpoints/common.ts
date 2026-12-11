/**
 * Shared path prefixes and the compact endpoint row type used by the whole
 * table-driven SDK. Every row is `[METHOD, pathTemplate, operationId]`.
 */
export type EndpointRow = readonly [method: string, path: string, operationId: string];

/** `/subscriptions/{subscriptionId}` */
export const SUB = "/subscriptions/{subscriptionId}";

/** `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}` */
export const RG = `${SUB}/resourceGroups/{resourceGroupName}`;

/** Resource-provider root of the DevTest Labs service inside a resource group. */
export const DTL = `${RG}/providers/Microsoft.DevTestLab`;

/** Lab collection path using the `{labName}` segment. */
export const LAB = `${DTL}/labs/{labName}`;

/** User profile collection path inside a lab. */
export const USER = `${LAB}/users/{userName}`;

/** Single virtual machine path. */
export const VM = `${LAB}/virtualmachines/{name}`;

/** Single service fabric path. */
export const SF = `${USER}/servicefabrics/{name}`;

/** Single disk path. */
export const DISK = `${USER}/disks/{name}`;

/** Single environment path. */
export const ENV = `${USER}/environments/{name}`;

/** Single secret path. */
export const SECRET = `${USER}/secrets/{name}`;

/** Single lab schedule path. */
export const SCHED = `${LAB}/schedules/{name}`;

/** Single policy path. */
export const POLICY = `${LAB}/policysets/{policySetName}/policies/{name}`;

/** Artifact source collection path. */
export const ARTIFACT_SRC = `${LAB}/artifactsources`;

/** Single custom image path. */
export const CUSTOM_IMAGE = `${LAB}/customimages/{name}`;

/** Single formula path. */
export const FORMULA = `${LAB}/formulas/{name}`;

/** Single notification channel path. */
export const CHANNEL = `${LAB}/notificationchannels/{name}`;

/** Single virtual network path. */
export const VNET = `${LAB}/virtualnetworks/{name}`;

/** Lab path using the `{name}` segment. */
export const LAB_NAME = `${DTL}/labs/{name}`;

/** Subscription-scoped schedule collection path. */
export const GLOBAL_SCHED = `${DTL}/schedules`;

/** Virtual machine schedule collection path. */
export const VM_SCHED = `${LAB}/virtualmachines/{virtualMachineName}/schedules`;

/** Service fabric schedule collection path. */
export const SF_SCHED = `${USER}/servicefabrics/{serviceFabricName}/schedules`;
