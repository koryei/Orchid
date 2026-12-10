import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type Usage, type UsagesListResult } from "./client";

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

/** Semantic MCP server exposing every operation of the network usage API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-usage-2017-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const USAGES_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription.");

const locationSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[-\w._]+$/)
  .describe("The location where resource usage is queried (for example westus).");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-11-01).");

const listUsagesSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const usageNameSchema = z
  .object({
    localizedValue: z.string().optional().describe("A localized string describing the resource name."),
    value: z.string().optional().describe("A string describing the resource name."),
  })
  .strict();

const usageSchema = z
  .object({
    currentValue: z.number().int().optional().describe("The current value of the usage."),
    id: z.string().optional().describe("Resource identifier."),
    limit: z.number().int().optional().describe("The limit of usage."),
    name: usageNameSchema.optional(),
    unit: z.enum(["Count"]).optional().describe("An enum describing the unit of measurement."),
  })
  .strict();

const usagesListResultSchema = z
  .object({
    nextLink: z.string().optional().describe("URL to get the next set of results."),
    value: z.array(usageSchema).optional().describe("The list network resource usages."),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function summarize(usages: readonly Usage[]): {
  total: number;
  nearLimit: { name: string; currentValue: number; limit: number; ratio: number }[];
  byName: Record<string, number>;
} {
  const byName: Record<string, number> = {};
  const nearLimit: { name: string; currentValue: number; limit: number; ratio: number }[] = [];
  for (const usage of usages) {
    const name = usage.name?.value ?? usage.name?.localizedValue ?? usage.id ?? "unknown";
    byName[name] = (byName[name] ?? 0) + 1;
    const currentValue = usage.currentValue ?? 0;
    const limit = usage.limit ?? 0;
    if (limit > 0 && currentValue / limit >= 0.8) {
      nearLimit.push({ name, currentValue, limit, ratio: Number((currentValue / limit).toFixed(3)) });
    }
  }
  nearLimit.sort((a, b) => b.ratio - a.ratio);
  return { total: usages.length, nearLimit, byName };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "usages_list",
      description: "List network usages for a subscription in a given location.",
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: listUsagesSchema,
      handler: (input) =>
        run(listUsagesSchema, input, async (parsed): Promise<UsagesListResult> =>
          client.listUsages({ location: parsed.location }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "usages_list_all",
      description: "List every network usage for a subscription, following nextLink pagination.",
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: listUsagesSchema,
      handler: (input) =>
        run(listUsagesSchema, input, async (parsed): Promise<Usage[]> =>
          client.listAllUsages({ location: parsed.location }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "usages_quota_pressure",
      description:
        "Summarize network quota pressure for a location: totals, per-resource counts and usages at 80% or more of their limit.",
      method: "GET",
      path: USAGES_PATH,
      operationId: "Usages_List",
      inputSchema: listUsagesSchema,
      handler: (input) =>
        run(listUsagesSchema, input, async (parsed) =>
          summarize(await client.listAllUsages({ location: parsed.location }, { apiVersion: parsed.apiVersion }))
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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

export { usagesListResultSchema, usageSchema, listUsagesSchema };
export type { ClientOptions };
