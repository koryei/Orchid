import { z } from "zod";
import {
  ApiError,
  DISK_PATH,
  DISKS_PATH,
  OrchidClient,
  type ClientOptions,
  type Disk,
  type DiskList,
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

/** Semantic MCP server exposing every operation of the Compute Disk Admin provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-disks-2018-07-30-preview-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Azure subscription.");
const locationSchema = z.string().min(1).describe("Location of the resource, e.g. redmond.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2018-07-30-preview.");

const disksListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    userSubscriptionId: z
      .string()
      .min(1)
      .optional()
      .describe("User Subscription Id which the resource belongs to."),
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
      .optional()
      .describe("The parameters of disk state."),
    sharePath: z
      .string()
      .min(1)
      .optional()
      .describe("The source share which the resource belongs to."),
    count: z.number().int().optional().describe("The maximum number of disks to return."),
    start: z.number().int().optional().describe("The start index of disks in query."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const disksGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    diskId: z.string().min(1).describe("The disk guid as identity."),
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
      name: "disks_list",
      description:
        "Returns a list of disks in a location, optionally filtered by user subscription, " +
        `disk state, share path and paged with count/start, from GET ${DISKS_PATH}.`,
      method: "GET",
      path: DISKS_PATH,
      operationId: "Disks_List",
      inputSchema: disksListSchema,
      handler: (input) =>
        run(disksListSchema, input, (parsed): Promise<DiskList> =>
          client.disksList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            userSubscriptionId: parsed.userSubscriptionId,
            status: parsed.status,
            sharePath: parsed.sharePath,
            count: parsed.count,
            start: parsed.start,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "disks_get",
      description: `Returns a single disk by its guid identity, from GET ${DISK_PATH}.`,
      method: "GET",
      path: DISK_PATH,
      operationId: "Disks_Get",
      inputSchema: disksGetSchema,
      handler: (input) =>
        run(disksGetSchema, input, (parsed): Promise<Disk> =>
          client.disksGet({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            diskId: parsed.diskId,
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
