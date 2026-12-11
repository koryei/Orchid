import { z } from "zod";

const CONTROL_CHARS = /[\u0000-\u001f\u007f]/;
const MAX_NAME_LENGTH = 128;
const MAX_TEXT_LENGTH = 2048;
const MAX_JSON_DEPTH = 10;
const MAX_KEYS = 64;

/** Rejects control characters, encoded traversal and oversized values. */
export function safeText(label: string, maxLength = MAX_TEXT_LENGTH): z.ZodType<string> {
  return z
    .string()
    .min(1, `${label} is required`)
    .max(maxLength, `${label} is too long`)
    .refine((value) => !CONTROL_CHARS.test(value), `${label} contains control characters`)
    .refine((value) => !/%2e|%2f|%5c/i.test(value), `${label} contains encoded traversal`)
    .refine((value) => !value.includes(".."), `${label} contains traversal segments`);
}

const boundedRecord: z.ZodType<Record<string, unknown>> = z
  .record(z.lazy(() => boundedJson))
  .refine((value) => Object.keys(value).length <= MAX_KEYS, "Too many keys in object")
  .refine((value) => Object.keys(value).every((key) => key.length <= MAX_NAME_LENGTH), "Object key is too long");

/**
 * Bounded JSON value. Nesting is capped by the SDK depth guard and every
 * collection is size bounded, so hostile payloads are refused cheaply.
 */
export const boundedJson: z.ZodType<unknown> = z.lazy(() =>
  z.union([
    z.string().max(MAX_TEXT_LENGTH),
    z.number().finite(),
    z.boolean(),
    z.null(),
    z.array(boundedJson).max(MAX_KEYS),
    boundedRecord,
  ])
);

const safeRecord = boundedRecord;

export const subscriptionId = safeText("subscriptionId").describe("The subscriptionID for the Azure user.");
export const resourceGroupName = safeText("resourceGroupName").describe(
  "Name of the resource group to which the resource belongs."
);
export const clusterName = safeText("clusterName", MAX_NAME_LENGTH).describe(
  "The name of the cluster within the resource group."
);
export const fileServerName = safeText("fileServerName", MAX_NAME_LENGTH).describe(
  "The name of the file server within the resource group."
);
export const jobName = safeText("jobName", MAX_NAME_LENGTH).describe("The name of the job within the resource group.");
export const location = safeText("location").describe("The location for which resource usage is queried.");
export const filter = safeText("filter").optional().describe("An OData $filter clause.");
export const select = safeText("select").optional().describe("An OData $select clause.");
export const maxResults = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("The maximum number of items to return in the response.");

const tags = z
  .record(z.string().max(MAX_NAME_LENGTH))
  .refine((value) => Object.keys(value).length <= MAX_KEYS, "Too many tags")
  .optional()
  .describe("The user specified tags associated with the resource.");

const resourceIdSchema = z.object({ id: safeText("id") }).strict().describe("Represents a resource ID.");

const userAccountSettingsSchema = z
  .object({
    adminUserName: safeText("adminUserName", MAX_NAME_LENGTH),
    adminUserPassword: z.string().max(MAX_TEXT_LENGTH).optional().describe("Admin user Password (linux only)."),
    adminUserSshPublicKey: z
      .string()
      .max(MAX_TEXT_LENGTH)
      .optional()
      .describe("SSH public keys used to authenticate with linux based VMs."),
  })
  .strict();

const imageReferenceSchema = z
  .object({
    publisher: safeText("publisher", MAX_NAME_LENGTH),
    offer: safeText("offer", MAX_NAME_LENGTH),
    sku: safeText("sku", MAX_NAME_LENGTH),
    version: z.string().max(MAX_NAME_LENGTH).optional(),
    virtualMachineImageId: z.string().max(MAX_TEXT_LENGTH).optional(),
  })
  .strict();

const virtualMachineConfigurationSchema = z.object({ imageReference: imageReferenceSchema.optional() }).strict();

const autoScaleSettingsSchema = z
  .object({
    minimumNodeCount: z.number().int().min(0).max(1000),
    maximumNodeCount: z.number().int().min(0).max(1000),
    initialNodeCount: z.number().int().min(0).max(1000).optional(),
  })
  .strict();

const manualScaleSettingsSchema = z
  .object({
    targetNodeCount: z.number().int().min(1).max(1000),
    nodeDeallocationOption: z.enum(["requeue", "terminate", "waitforjobcompletion", "unknown"]).optional(),
  })
  .strict();

const scaleSettingsSchema = z
  .object({
    manual: manualScaleSettingsSchema.optional(),
    autoScale: autoScaleSettingsSchema.optional(),
  })
  .strict();

const clusterBasePropertiesSchema = z
  .object({
    vmSize: safeText("vmSize", MAX_NAME_LENGTH).describe("The size of the virtual machines in the cluster."),
    userAccountSettings: userAccountSettingsSchema,
    vmPriority: z.enum(["dedicated", "lowpriority"]).optional(),
    scaleSettings: scaleSettingsSchema.optional(),
    virtualMachineConfiguration: virtualMachineConfigurationSchema.optional(),
    subnet: resourceIdSchema.optional(),
    nodeSetup: safeRecord.optional(),
  })
  .strict();

export const clusterCreateParametersSchema = z
  .object({
    location: safeText("location").describe("The region in which to create the cluster."),
    tags,
    properties: clusterBasePropertiesSchema.optional(),
  })
  .strict();

export const clusterUpdateParametersSchema = z
  .object({
    tags,
    properties: z.object({ scaleSettings: scaleSettingsSchema.optional() }).strict().optional(),
  })
  .strict();

const dataDisksSchema = z
  .object({
    diskSizeInGB: z.number().int().min(1).max(4096),
    diskCount: z.number().int().min(1).max(64),
    storageAccountType: z.enum(["Standard_LRS", "Premium_LRS"]),
    cachingType: z.enum(["none", "readonly", "readwrite"]).optional(),
  })
  .strict();

const sshConfigurationSchema = z
  .object({
    userAccountSettings: userAccountSettingsSchema,
    publicIPsToAllow: z.array(z.string().max(MAX_TEXT_LENGTH)).max(16).optional(),
  })
  .strict();

export const fileServerCreateParametersSchema = z
  .object({
    location: safeText("location").describe("The region in which to create the File Server."),
    tags,
    properties: z
      .object({
        vmSize: safeText("vmSize", MAX_NAME_LENGTH),
        sshConfiguration: sshConfigurationSchema,
        dataDisks: dataDisksSchema,
        subnet: resourceIdSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const environmentVariableSchema = z
  .object({ name: safeText("name", MAX_NAME_LENGTH), value: z.string().max(MAX_TEXT_LENGTH) })
  .strict();

const secretVariableSchema = z
  .object({
    name: safeText("name", MAX_NAME_LENGTH),
    value: z.string().max(MAX_TEXT_LENGTH).optional(),
    valueSecretReference: safeRecord.optional(),
  })
  .strict();

const inputDirectorySchema = z.object({ id: safeText("id", MAX_NAME_LENGTH), path: safeText("path") }).strict();

const outputDirectorySchema = z
  .object({
    id: safeText("id", MAX_NAME_LENGTH),
    pathPrefix: safeText("pathPrefix"),
    pathSuffix: z.string().max(MAX_TEXT_LENGTH).optional(),
    type: z.enum(["model", "logs", "summary", "custom"]).optional(),
    createNew: z.boolean().optional(),
  })
  .strict();

const jobBasePropertiesSchema = z
  .object({
    cluster: resourceIdSchema,
    nodeCount: z.number().int().min(1).max(1000),
    stdOutErrPathPrefix: safeText("stdOutErrPathPrefix"),
    priority: z.number().int().min(-1000).max(1000).optional(),
    constraints: z.object({ maxWallClockTime: z.string().max(MAX_NAME_LENGTH).optional() }).strict().optional(),
    experimentName: z.string().max(MAX_NAME_LENGTH).optional(),
    inputDirectories: z.array(inputDirectorySchema).max(16).optional(),
    outputDirectories: z.array(outputDirectorySchema).max(16).optional(),
    environmentVariables: z.array(environmentVariableSchema).max(64).optional(),
    secrets: z.array(secretVariableSchema).max(64).optional(),
    containerSettings: safeRecord.optional(),
    customToolkitSettings: z.object({ commandLine: z.string().max(MAX_TEXT_LENGTH).optional() }).strict().optional(),
    mountVolumes: safeRecord.optional(),
    jobPreparation: z.object({ commandLine: safeText("commandLine") }).strict().optional(),
    caffeSettings: safeRecord.optional(),
    caffe2Settings: safeRecord.optional(),
    chainerSettings: safeRecord.optional(),
    cntkSettings: safeRecord.optional(),
    pyTorchSettings: safeRecord.optional(),
    tensorFlowSettings: safeRecord.optional(),
  })
  .strict();

export const jobCreateParametersSchema = z
  .object({
    location: safeText("location").describe("The region in which to create the job."),
    tags,
    properties: jobBasePropertiesSchema.optional(),
  })
  .strict();

export const outputdirectoryid = safeText("outputdirectoryid", MAX_NAME_LENGTH).describe(
  "Id of the job output directory."
);
export const directory = z.string().max(MAX_TEXT_LENGTH).optional().describe("The path to the directory.");
export const linkexpiryinminutes = z.number().int().min(5).max(600).optional();

export const PATH_PARAMS: Record<string, z.ZodTypeAny> = {
  subscriptionId,
  resourceGroupName,
  clusterName,
  fileServerName,
  jobName,
  location,
};

export const PAGED_PARAMS: Record<string, z.ZodTypeAny> = { filter, select, maxResults };

export const BODY_PARAMS: Record<string, z.ZodTypeAny> = {
  Clusters_Create: clusterCreateParametersSchema,
  Clusters_Update: clusterUpdateParametersSchema,
  FileServers_Create: fileServerCreateParametersSchema,
  Jobs_Create: jobCreateParametersSchema,
};

export const EXTRA_PARAMS: Record<string, Record<string, z.ZodTypeAny>> = {
  Jobs_ListOutputFiles: { outputdirectoryid, directory, linkexpiryinminutes, maxResults },
};
