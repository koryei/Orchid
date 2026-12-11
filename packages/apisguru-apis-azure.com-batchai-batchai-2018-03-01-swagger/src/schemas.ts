import { z } from "zod";

export const subscriptionId = z.string().min(1).describe("The subscriptionID for the Azure user.");
export const resourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the resource group to which the resource belongs.");
export const clusterName = z.string().min(1).max(64).describe("The name of the cluster within the resource group.");
export const fileServerName = z
  .string()
  .min(1)
  .max(64)
  .describe("The name of the file server within the resource group.");
export const jobName = z.string().min(1).max(64).describe("The name of the job within the resource group.");
export const location = z.string().min(1).describe("The location for which resource usage is queried.");
export const filter = z.string().min(1).optional().describe("An OData $filter clause.");
export const select = z.string().min(1).optional().describe("An OData $select clause.");
export const maxResults = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .optional()
  .describe("The maximum number of items to return in the response.");

const tags = z.record(z.string()).optional().describe("The user specified tags associated with the resource.");

const resourceIdSchema = z
  .object({ id: z.string().min(1).describe("The ID of the resource") })
  .strict()
  .describe("Represents a resource ID.");

const userAccountSettingsSchema = z
  .object({
    adminUserName: z.string().min(1).describe("Specifies the name of the administrator account."),
    adminUserPassword: z.string().optional().describe("Admin user Password (linux only)."),
    adminUserSshPublicKey: z
      .string()
      .optional()
      .describe("SSH public keys used to authenticate with linux based VMs."),
  })
  .strict();

const imageReferenceSchema = z
  .object({
    publisher: z.string().min(1),
    offer: z.string().min(1),
    sku: z.string().min(1),
    version: z.string().optional(),
    virtualMachineImageId: z.string().optional(),
  })
  .strict();

const virtualMachineConfigurationSchema = z.object({ imageReference: imageReferenceSchema.optional() }).strict();

const autoScaleSettingsSchema = z
  .object({
    minimumNodeCount: z.number().int(),
    maximumNodeCount: z.number().int(),
    initialNodeCount: z.number().int().optional(),
  })
  .strict();

const manualScaleSettingsSchema = z
  .object({
    targetNodeCount: z.number().int(),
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
    vmSize: z.string().min(1).describe("The size of the virtual machines in the cluster."),
    userAccountSettings: userAccountSettingsSchema,
    vmPriority: z.enum(["dedicated", "lowpriority"]).optional(),
    scaleSettings: scaleSettingsSchema.optional(),
    virtualMachineConfiguration: virtualMachineConfigurationSchema.optional(),
    subnet: resourceIdSchema.optional(),
    nodeSetup: z.record(z.unknown()).optional(),
  })
  .strict();

export const clusterCreateParametersSchema = z
  .object({
    location: z.string().min(1).describe("The region in which to create the cluster."),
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
    diskSizeInGB: z.number().int(),
    diskCount: z.number().int(),
    storageAccountType: z.enum(["Standard_LRS", "Premium_LRS"]),
    cachingType: z.enum(["none", "readonly", "readwrite"]).optional(),
  })
  .strict();

const sshConfigurationSchema = z
  .object({
    userAccountSettings: userAccountSettingsSchema,
    publicIPsToAllow: z.array(z.string()).optional(),
  })
  .strict();

export const fileServerCreateParametersSchema = z
  .object({
    location: z.string().min(1).describe("The region in which to create the File Server."),
    tags,
    properties: z
      .object({
        vmSize: z.string().min(1),
        sshConfiguration: sshConfigurationSchema,
        dataDisks: dataDisksSchema,
        subnet: resourceIdSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const environmentVariableSchema = z.object({ name: z.string().min(1), value: z.string() }).strict();

const secretVariableSchema = z
  .object({
    name: z.string().min(1),
    value: z.string().optional(),
    valueSecretReference: z.record(z.unknown()).optional(),
  })
  .strict();

const inputDirectorySchema = z.object({ id: z.string().min(1), path: z.string().min(1) }).strict();

const outputDirectorySchema = z
  .object({
    id: z.string().min(1),
    pathPrefix: z.string().min(1),
    pathSuffix: z.string().optional(),
    type: z.enum(["model", "logs", "summary", "custom"]).optional(),
    createNew: z.boolean().optional(),
  })
  .strict();

const jobBasePropertiesSchema = z
  .object({
    cluster: resourceIdSchema,
    nodeCount: z.number().int(),
    stdOutErrPathPrefix: z.string().min(1),
    priority: z.number().int().min(-1000).max(1000).optional(),
    constraints: z.object({ maxWallClockTime: z.string().optional() }).strict().optional(),
    experimentName: z.string().optional(),
    inputDirectories: z.array(inputDirectorySchema).optional(),
    outputDirectories: z.array(outputDirectorySchema).optional(),
    environmentVariables: z.array(environmentVariableSchema).optional(),
    secrets: z.array(secretVariableSchema).optional(),
    containerSettings: z.record(z.unknown()).optional(),
    customToolkitSettings: z.object({ commandLine: z.string().optional() }).strict().optional(),
    mountVolumes: z.record(z.unknown()).optional(),
    jobPreparation: z.object({ commandLine: z.string().min(1) }).strict().optional(),
    caffeSettings: z.record(z.unknown()).optional(),
    caffe2Settings: z.record(z.unknown()).optional(),
    chainerSettings: z.record(z.unknown()).optional(),
    cntkSettings: z.record(z.unknown()).optional(),
    pyTorchSettings: z.record(z.unknown()).optional(),
    tensorFlowSettings: z.record(z.unknown()).optional(),
  })
  .strict();

export const jobCreateParametersSchema = z
  .object({
    location: z.string().min(1).describe("The region in which to create the job."),
    tags,
    properties: jobBasePropertiesSchema.optional(),
  })
  .strict();

export const outputdirectoryid = z.string().min(1).describe("Id of the job output directory.");
export const directory = z.string().optional().describe("The path to the directory.");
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
