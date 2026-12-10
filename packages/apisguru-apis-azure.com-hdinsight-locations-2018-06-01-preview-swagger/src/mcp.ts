import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BillingResponseListResult,
  type CapabilitiesResult,
  type UsagesListResult,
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

/** Semantic MCP server exposing every operation of the Azure HDInsight Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-locations-2018-06-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const LOCATIONS_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription");

const locationSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The Azure location (region) for which to make the request, e.g. \"West US\"");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("HDInsight client API version override (defaults to 2018-06-01-preview)");

const locationInputSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "locations_list_billing_specs",
      description: "Lists the billingSpecs for the specified subscription and location.",
      method: "GET",
      path: `${LOCATIONS_BASE}/billingSpecs`,
      operationId: "Locations_ListBillingSpecs",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(locationInputSchema, input, async (parsed): Promise<BillingResponseListResult> =>
          client.listBillingSpecs(
            { subscriptionId: parsed.subscriptionId, location: parsed.location },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "locations_get_capabilities",
      description: "Gets the capabilities for the specified location.",
      method: "GET",
      path: `${LOCATIONS_BASE}/capabilities`,
      operationId: "Locations_GetCapabilities",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(locationInputSchema, input, async (parsed): Promise<CapabilitiesResult> =>
          client.getCapabilities(
            { subscriptionId: parsed.subscriptionId, location: parsed.location },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "locations_list_usages",
      description: "Lists the usages for the specified location.",
      method: "GET",
      path: `${LOCATIONS_BASE}/usages`,
      operationId: "Locations_ListUsages",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(locationInputSchema, input, async (parsed): Promise<UsagesListResult> =>
          client.listUsages(
            { subscriptionId: parsed.subscriptionId, location: parsed.location },
            { apiVersion: parsed.apiVersion }
          )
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
