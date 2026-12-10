import { z } from "zod";
import {
  ApiError,
  BACKUP_LOCATION_CREATE_BACKUP_PATH,
  BACKUP_LOCATION_PATH,
  BACKUP_LOCATIONS_PATH,
  OrchidClient,
  type Backup,
  type BackupLocation,
  type BackupLocationList,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the backup locations provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-backuplocations-2016-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdField = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Azure subscription.");
const resourceGroupNameField = z.string().min(1).describe("Name of the resource group.");
const locationField = z.string().min(1).describe("Name of the backup location.");
const apiVersionField = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2016-05-01");

const backupLocationsListSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    apiVersion: apiVersionField,
  })
  .strict();

const backupLocationsGetSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    location: locationField,
    apiVersion: apiVersionField,
  })
  .strict();

const externalStoreSchema = z
  .object({
    availableCapacity: z.string().optional(),
    backupFrequencyInHours: z.number().int().optional(),
    backupRetentionPeriodInDays: z.number().int().optional(),
    encryptionKeyBase64: z.string().optional(),
    isBackupSchedulerEnabled: z.boolean().optional(),
    lastBackupTime: z.string().optional(),
    nextBackupTime: z.string().optional(),
    password: z.string().optional(),
    path: z.string().optional(),
    userName: z.string().optional(),
  })
  .strict();

const backupLocationSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().optional(),
    name: z.string().optional(),
    tags: z.record(z.string()).optional(),
    type: z.string().optional(),
    properties: z
      .object({
        externalStoreDefault: externalStoreSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const backupLocationsUpdateSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    location: locationField,
    apiVersion: apiVersionField,
    body: backupLocationSchema.describe("Backup location object."),
  })
  .strict();

const backupLocationsCreateBackupSchema = z
  .object({
    subscriptionId: subscriptionIdField,
    resourceGroupName: resourceGroupNameField,
    location: locationField,
    apiVersion: apiVersionField,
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
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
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
      name: "backup_locations_list",
      description:
        "Returns the list of backup locations of a resource group from " +
        `GET ${BACKUP_LOCATIONS_PATH}.`,
      method: "GET",
      path: BACKUP_LOCATIONS_PATH,
      operationId: "BackupLocations_List",
      inputSchema: backupLocationsListSchema,
      handler: (input) =>
        run(
          backupLocationsListSchema,
          input,
          (parsed): Promise<BackupLocationList> =>
            client.backupLocationsList({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "backup_locations_get",
      description:
        "Returns a specific backup location based on name from " + `GET ${BACKUP_LOCATION_PATH}.`,
      method: "GET",
      path: BACKUP_LOCATION_PATH,
      operationId: "BackupLocations_Get",
      inputSchema: backupLocationsGetSchema,
      handler: (input) =>
        run(
          backupLocationsGetSchema,
          input,
          (parsed): Promise<BackupLocation> =>
            client.backupLocationsGet({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "backup_locations_update",
      description:
        "Updates a backup location with the supplied backup location object via " +
        `PUT ${BACKUP_LOCATION_PATH}.`,
      method: "PUT",
      path: BACKUP_LOCATION_PATH,
      operationId: "BackupLocations_Update",
      inputSchema: backupLocationsUpdateSchema,
      handler: (input) =>
        run(
          backupLocationsUpdateSchema,
          input,
          (parsed): Promise<BackupLocation> =>
            client.backupLocationsUpdate({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
              body: parsed.body,
            })
        ),
    },
    {
      name: "backup_locations_create_backup",
      description:
        "Backs up a specific backup location via " + `POST ${BACKUP_LOCATION_CREATE_BACKUP_PATH}.`,
      method: "POST",
      path: BACKUP_LOCATION_CREATE_BACKUP_PATH,
      operationId: "BackupLocations_CreateBackup",
      inputSchema: backupLocationsCreateBackupSchema,
      handler: (input) =>
        run(
          backupLocationsCreateBackupSchema,
          input,
          (parsed): Promise<Backup> =>
            client.backupLocationsCreateBackup({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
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
