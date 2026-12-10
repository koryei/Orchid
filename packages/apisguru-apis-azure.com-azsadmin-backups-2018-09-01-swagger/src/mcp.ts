import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Backup,
  type BackupList,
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

/** Semantic MCP server exposing every operation of the Backup Management service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-backups-2018-09-01-swagger";
const SERVER_VERSION = "0.0.1";

const BACKUPS_PATH =
  "/subscriptions/{subscriptionId}/resourcegroups/{resourceGroupName}" +
  "/providers/Microsoft.Backup.Admin/backupLocations/{location}/backups";
const BACKUP_PATH = `${BACKUPS_PATH}/{backup}`;
const RESTORE_PATH = `${BACKUP_PATH}/restore`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-09-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify Microsoft Azure subscription");

const resourceGroupNameSchema = z.string().min(1).describe("Name of the resource group");

const locationSchema = z.string().min(1).describe("Name of the backup location");

const backupSchema = z.string().min(1).describe("Name of the backup");

const restoreOptionsSchema = z
  .object({
    decryptionCertBase64: z
      .string()
      .optional()
      .describe("The certificate file raw data in Base64 string. This should be the .pfx file with the private key."),
    decryptionCertPassword: z
      .string()
      .optional()
      .describe("The password for the decryption certificate."),
    roleName: z
      .string()
      .optional()
      .describe(
        "The Azure Stack role name for restore, set it to empty for all infrastructure role"
      ),
  })
  .strict()
  .describe("Properties for restore options");

const backupsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const backupsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    backup: backupSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const backupsRestoreSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    backup: backupSchema,
    restoreOptions: restoreOptionsSchema,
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
  let parsed: z.infer<Schema>;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "backups_list",
      description: `Returns a list of backups from a location from GET ${BACKUPS_PATH}.`,
      method: "GET",
      path: BACKUPS_PATH,
      operationId: "Backups_List",
      inputSchema: backupsListSchema,
      handler: (input) =>
        run(backupsListSchema, input, async (parsed): Promise<BackupList> =>
          client.backupsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "backups_get",
      description: `Returns a backup from a location based on name from GET ${BACKUP_PATH}.`,
      method: "GET",
      path: BACKUP_PATH,
      operationId: "Backups_Get",
      inputSchema: backupsGetSchema,
      handler: (input) =>
        run(backupsGetSchema, input, async (parsed): Promise<Backup> =>
          client.backupsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            backup: parsed.backup,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "backups_restore",
      description:
        `Restores a backup, optionally scoped to a single infrastructure role, from POST ${RESTORE_PATH}.`,
      method: "POST",
      path: RESTORE_PATH,
      operationId: "Backups_Restore",
      inputSchema: backupsRestoreSchema,
      handler: (input) =>
        run(backupsRestoreSchema, input, async (parsed): Promise<unknown> =>
          client.backupsRestore({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            backup: parsed.backup,
            restoreOptions: parsed.restoreOptions,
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
