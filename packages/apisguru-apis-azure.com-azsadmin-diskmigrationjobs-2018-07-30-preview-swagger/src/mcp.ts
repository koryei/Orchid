import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DiskListInput,
  type DiskMigrationJob,
  type DiskMigrationJobList,
  type ManagedDisk,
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

/** Semantic MCP server exposing every operation of the Disk Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-diskmigrationjobs-2018-07-30-preview-swagger";
const SERVER_VERSION = "0.0.1";
const JOBS_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/diskmigrationjobs";
const JOB_PATH = `${JOBS_PATH}/{migrationId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription");
const locationSchema = z.string().min(1).describe("Location of the resource, e.g. redmond");
const migrationIdSchema = z.string().min(1).describe("The migration job guid name");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2018-07-30-preview");

const managedDiskSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    location: z.string().optional(),
    properties: z
      .object({
        diskId: z.string().optional(),
        diskSku: z
          .enum([
            "Standard_LRS",
            "Standard_ZRS",
            "Standard_GRS",
            "Standard_RAGRS",
            "Premium_LRS",
            "StandardSSD_LRS",
            "UltraSSD_LRS",
          ])
          .optional(),
        diskType: z.enum(["Undefined", "Disk", "Snapshot", "RestorePoint", "ManagedBlob"]).optional(),
        sharePath: z.string().optional(),
        status: z
          .enum([
            "Undefined",
            "Unattached",
            "Attached",
            "Reserved",
            "ActiveSAS",
            "Unknown",
            "All",
            "Recommended",
            "OfflineMigration",
            "OnlineMigration",
          ])
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    status: z.string().min(1).optional().describe("The parameters of disk migration job status"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    migrationId: migrationIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    migrationId: migrationIdSchema,
    targetShare: z.string().min(1).describe("The target share name"),
    body: z.array(managedDiskSchema).describe("The parameters of disk list"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const cancelSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    migrationId: migrationIdSchema,
    body: z.array(managedDiskSchema).optional().describe("Optional disk list body"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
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
      name: "list_disk_migration_jobs",
      description: `Returns a list of disk migration jobs from GET ${JOBS_PATH}.`,
      method: "GET",
      path: JOBS_PATH,
      operationId: "DiskMigrationJobs_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<DiskMigrationJobList> =>
          client.listDiskMigrationJobs({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            status: parsed.status,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "get_disk_migration_job",
      description: `Returns the requested disk migration job from GET ${JOB_PATH}.`,
      method: "GET",
      path: JOB_PATH,
      operationId: "DiskMigrationJobs_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DiskMigrationJob> =>
          client.getDiskMigrationJob({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            migrationId: parsed.migrationId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "create_disk_migration_job",
      description: `Creates a disk migration job from a disk list via PUT ${JOB_PATH}.`,
      method: "PUT",
      path: JOB_PATH,
      operationId: "DiskMigrationJobs_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<DiskMigrationJob> =>
          client.createDiskMigrationJob({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            migrationId: parsed.migrationId,
            targetShare: parsed.targetShare,
            body: parsed.body as DiskListInput,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "cancel_disk_migration_job",
      description: `Cancels a disk migration job via POST ${JOB_PATH}/Cancel.`,
      method: "POST",
      path: `${JOB_PATH}/Cancel`,
      operationId: "DiskMigrationJobs_Cancel",
      inputSchema: cancelSchema,
      handler: (input) =>
        run(cancelSchema, input, async (parsed): Promise<DiskMigrationJob> =>
          client.cancelDiskMigrationJob({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            migrationId: parsed.migrationId,
            body: parsed.body as DiskListInput | undefined,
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

export type { ClientOptions, ManagedDisk };
