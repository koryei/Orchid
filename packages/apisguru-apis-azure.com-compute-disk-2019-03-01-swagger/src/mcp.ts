import { z } from "zod";
import {
  ApiError,
  DISK_GRANT_ACCESS_PATH,
  DISK_PATH,
  DISK_REVOKE_ACCESS_PATH,
  OrchidClient,
  RESOURCE_GROUP_DISKS_PATH,
  RESOURCE_GROUP_SNAPSHOTS_PATH,
  SNAPSHOT_GRANT_ACCESS_PATH,
  SNAPSHOT_PATH,
  SNAPSHOT_REVOKE_ACCESS_PATH,
  SUBSCRIPTION_DISKS_PATH,
  SUBSCRIPTION_SNAPSHOTS_PATH,
  type AccessUri,
  type ClientOptions,
  type Disk,
  type DiskList,
  type Snapshot,
  type SnapshotList,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Compute Disk provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-compute-disk-2019-03-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .describe("The name of the resource group.");
const diskNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the managed disk. Immutable once created; a-z, A-Z, 0-9 and _ only.");
const snapshotNameSchema = z
  .string()
  .min(1)
  .max(80)
  .describe("The name of the snapshot. Immutable once created; a-z, A-Z, 0-9 and _ only.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-03-01.");

const tagsSchema = z.record(z.string()).describe("Resource tags.");
const osTypeSchema = z.enum(["Windows", "Linux"]).describe("The operating system type.");
const creationDataSchema = z
  .object({
    createOption: z.enum(["Empty", "Attach", "FromImage", "Import", "Copy", "Restore", "Upload"]),
    imageReference: z
      .object({
        id: z.string().min(1),
        lun: z.number().int().optional(),
      })
      .strict()
      .optional(),
    sourceResourceId: z.string().optional(),
    sourceUniqueId: z.string().optional(),
    sourceUri: z.string().optional(),
    storageAccountId: z.string().optional(),
    uploadSizeBytes: z.number().int().optional(),
  })
  .strict()
  .describe("Data used when creating a disk.");

const encryptionSettingsCollectionSchema = z
  .object({
    enabled: z.boolean(),
    encryptionSettings: z
      .array(
        z
          .object({
            diskEncryptionKey: z
              .object({ secretUrl: z.string().min(1), sourceVault: z.object({ id: z.string().optional() }).strict() })
              .strict()
              .optional(),
            keyEncryptionKey: z
              .object({ keyUrl: z.string().min(1), sourceVault: z.object({ id: z.string().optional() }).strict() })
              .strict()
              .optional(),
          })
          .strict()
      )
      .optional(),
    encryptionSettingsVersion: z.string().optional(),
  })
  .strict();

const diskPropertiesSchema = z
  .object({
    creationData: creationDataSchema,
    diskIOPSReadWrite: z.number().int().optional(),
    diskMBpsReadWrite: z.number().int().optional(),
    diskSizeBytes: z.number().int().optional(),
    diskSizeGB: z.number().int().optional(),
    diskState: z
      .enum(["Unattached", "Attached", "Reserved", "ActiveSAS", "ReadyToUpload", "ActiveUpload"])
      .optional(),
    encryptionSettingsCollection: encryptionSettingsCollectionSchema.optional(),
    hyperVGeneration: z.enum(["V1", "V2"]).optional(),
    osType: osTypeSchema.optional(),
    provisioningState: z.string().optional(),
    timeCreated: z.string().optional(),
    uniqueId: z.string().optional(),
  })
  .strict();

const diskSkuSchema = z
  .object({
    name: z.enum(["Standard_LRS", "Premium_LRS", "StandardSSD_LRS", "UltraSSD_LRS"]).optional(),
    tier: z.string().optional(),
  })
  .strict();

const snapshotSkuSchema = z
  .object({
    name: z.enum(["Standard_LRS", "Premium_LRS", "Standard_ZRS"]).optional(),
    tier: z.string().optional(),
  })
  .strict();

const diskSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    managedBy: z.string().optional(),
    properties: diskPropertiesSchema.optional(),
    sku: diskSkuSchema.optional(),
    zones: z.array(z.string()).optional(),
  })
  .strict();

const snapshotPropertiesSchema = z
  .object({
    creationData: creationDataSchema,
    diskSizeBytes: z.number().int().optional(),
    diskSizeGB: z.number().int().optional(),
    encryptionSettingsCollection: encryptionSettingsCollectionSchema.optional(),
    hyperVGeneration: z.enum(["V1", "V2"]).optional(),
    incremental: z.boolean().optional(),
    osType: osTypeSchema.optional(),
    provisioningState: z.string().optional(),
    timeCreated: z.string().optional(),
    uniqueId: z.string().optional(),
  })
  .strict();

const snapshotSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1),
    name: z.string().optional(),
    tags: tagsSchema.optional(),
    type: z.string().optional(),
    managedBy: z.string().optional(),
    properties: snapshotPropertiesSchema.optional(),
    sku: snapshotSkuSchema.optional(),
  })
  .strict();

const diskUpdateSchema = z
  .object({
    properties: diskPropertiesSchema.partial().optional(),
    sku: diskSkuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const snapshotUpdateSchema = z
  .object({
    properties: snapshotPropertiesSchema.partial().optional(),
    sku: snapshotSkuSchema.optional(),
    tags: tagsSchema.optional(),
  })
  .strict();

const grantAccessDataSchema = z
  .object({
    access: z.enum(["None", "Read", "Write"]),
    durationInSeconds: z.number().int().describe("Time duration in seconds until the SAS access expires."),
  })
  .strict();

const subscriptionSchema = z
  .object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const diskSchemaParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    diskName: diskNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const snapshotSchemaParams = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    snapshotName: snapshotNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "disks_list",
      description: `Lists all the disks under a subscription. GET ${SUBSCRIPTION_DISKS_PATH}`,
      method: "GET",
      path: SUBSCRIPTION_DISKS_PATH,
      operationId: "Disks_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<DiskList> =>
          client.disksList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "snapshots_list",
      description: `Lists snapshots under a subscription. GET ${SUBSCRIPTION_SNAPSHOTS_PATH}`,
      method: "GET",
      path: SUBSCRIPTION_SNAPSHOTS_PATH,
      operationId: "Snapshots_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, (parsed): Promise<SnapshotList> =>
          client.snapshotsList({ subscriptionId: parsed.subscriptionId, apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "disks_list_by_resource_group",
      description: `Lists all the disks under a resource group. GET ${RESOURCE_GROUP_DISKS_PATH}`,
      method: "GET",
      path: RESOURCE_GROUP_DISKS_PATH,
      operationId: "Disks_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<DiskList> =>
          client.disksListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disks_get",
      description: `Gets information about a disk. GET ${DISK_PATH}`,
      method: "GET",
      path: DISK_PATH,
      operationId: "Disks_Get",
      inputSchema: diskSchemaParams,
      handler: (input) =>
        run(diskSchemaParams, input, (parsed): Promise<Disk> =>
          client.disksGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            diskName: parsed.diskName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disks_create_or_update",
      description: `Creates or updates a disk. PUT ${DISK_PATH}`,
      method: "PUT",
      path: DISK_PATH,
      operationId: "Disks_CreateOrUpdate",
      inputSchema: diskSchemaParams.extend({ body: diskSchema }),
      handler: (input) =>
        run(diskSchemaParams.extend({ body: diskSchema }), input, (parsed): Promise<Disk> =>
          client.disksCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              diskName: parsed.diskName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "disks_update",
      description: `Updates (patches) a disk. PATCH ${DISK_PATH}`,
      method: "PATCH",
      path: DISK_PATH,
      operationId: "Disks_Update",
      inputSchema: diskSchemaParams.extend({ body: diskUpdateSchema }),
      handler: (input) =>
        run(diskSchemaParams.extend({ body: diskUpdateSchema }), input, (parsed): Promise<Disk> =>
          client.disksUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              diskName: parsed.diskName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body
          )
        ),
    },
    {
      name: "disks_delete",
      description: `Deletes a disk. DELETE ${DISK_PATH}`,
      method: "DELETE",
      path: DISK_PATH,
      operationId: "Disks_Delete",
      inputSchema: diskSchemaParams,
      handler: (input) =>
        run(diskSchemaParams, input, (parsed): Promise<void> =>
          client.disksDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            diskName: parsed.diskName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disks_grant_access",
      description: `Grants access to a disk. POST ${DISK_GRANT_ACCESS_PATH}`,
      method: "POST",
      path: DISK_GRANT_ACCESS_PATH,
      operationId: "Disks_GrantAccess",
      inputSchema: diskSchemaParams.extend({ body: grantAccessDataSchema }),
      handler: (input) =>
        run(
          diskSchemaParams.extend({ body: grantAccessDataSchema }),
          input,
          (parsed): Promise<AccessUri> =>
            client.disksGrantAccess(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                diskName: parsed.diskName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "disks_revoke_access",
      description: `Revokes access to a disk. POST ${DISK_REVOKE_ACCESS_PATH}`,
      method: "POST",
      path: DISK_REVOKE_ACCESS_PATH,
      operationId: "Disks_RevokeAccess",
      inputSchema: diskSchemaParams,
      handler: (input) =>
        run(diskSchemaParams, input, (parsed): Promise<void> =>
          client.disksRevokeAccess({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            diskName: parsed.diskName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_list_by_resource_group",
      description: `Lists snapshots under a resource group. GET ${RESOURCE_GROUP_SNAPSHOTS_PATH}`,
      method: "GET",
      path: RESOURCE_GROUP_SNAPSHOTS_PATH,
      operationId: "Snapshots_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, (parsed): Promise<SnapshotList> =>
          client.snapshotsListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_get",
      description: `Gets information about a snapshot. GET ${SNAPSHOT_PATH}`,
      method: "GET",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Get",
      inputSchema: snapshotSchemaParams,
      handler: (input) =>
        run(snapshotSchemaParams, input, (parsed): Promise<Snapshot> =>
          client.snapshotsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            snapshotName: parsed.snapshotName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_create_or_update",
      description: `Creates or updates a snapshot. PUT ${SNAPSHOT_PATH}`,
      method: "PUT",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_CreateOrUpdate",
      inputSchema: snapshotSchemaParams.extend({ body: snapshotSchema }),
      handler: (input) =>
        run(
          snapshotSchemaParams.extend({ body: snapshotSchema }),
          input,
          (parsed): Promise<Snapshot> =>
            client.snapshotsCreateOrUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                snapshotName: parsed.snapshotName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "snapshots_update",
      description: `Updates (patches) a snapshot. PATCH ${SNAPSHOT_PATH}`,
      method: "PATCH",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Update",
      inputSchema: snapshotSchemaParams.extend({ body: snapshotUpdateSchema }),
      handler: (input) =>
        run(
          snapshotSchemaParams.extend({ body: snapshotUpdateSchema }),
          input,
          (parsed): Promise<Snapshot> =>
            client.snapshotsUpdate(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                snapshotName: parsed.snapshotName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "snapshots_delete",
      description: `Deletes a snapshot. DELETE ${SNAPSHOT_PATH}`,
      method: "DELETE",
      path: SNAPSHOT_PATH,
      operationId: "Snapshots_Delete",
      inputSchema: snapshotSchemaParams,
      handler: (input) =>
        run(snapshotSchemaParams, input, (parsed): Promise<void> =>
          client.snapshotsDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            snapshotName: parsed.snapshotName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "snapshots_grant_access",
      description: `Grants access to a snapshot. POST ${SNAPSHOT_GRANT_ACCESS_PATH}`,
      method: "POST",
      path: SNAPSHOT_GRANT_ACCESS_PATH,
      operationId: "Snapshots_GrantAccess",
      inputSchema: snapshotSchemaParams.extend({ body: grantAccessDataSchema }),
      handler: (input) =>
        run(
          snapshotSchemaParams.extend({ body: grantAccessDataSchema }),
          input,
          (parsed): Promise<AccessUri> =>
            client.snapshotsGrantAccess(
              {
                subscriptionId: parsed.subscriptionId,
                resourceGroupName: parsed.resourceGroupName,
                snapshotName: parsed.snapshotName,
                apiVersion: parsed.apiVersion,
              },
              parsed.body
            )
        ),
    },
    {
      name: "snapshots_revoke_access",
      description: `Revokes access to a snapshot. POST ${SNAPSHOT_REVOKE_ACCESS_PATH}`,
      method: "POST",
      path: SNAPSHOT_REVOKE_ACCESS_PATH,
      operationId: "Snapshots_RevokeAccess",
      inputSchema: snapshotSchemaParams,
      handler: (input) =>
        run(snapshotSchemaParams, input, (parsed): Promise<void> =>
          client.snapshotsRevokeAccess({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            snapshotName: parsed.snapshotName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
