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

/** Semantic MCP server exposing every operation of the Azure HDInsight Locations API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hdinsight-locations-2015-03-01-preview-swagger";
const SERVER_VERSION = "0.0.1";
const LOCATION_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.HDInsight/locations/{location}";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The subscription credentials which uniquely identify a Microsoft Azure subscription");

const locationSchema = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9 _-]+$/)
  .describe("The Azure location (region) for which to make the request");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-03-01-preview)");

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
      description: "Lists the billing specifications for the specified subscription and location.",
      method: "GET",
      path: `${LOCATION_BASE}/billingSpecs`,
      operationId: "Locations_ListBillingSpecs",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(locationInputSchema, input, async (parsed): Promise<BillingResponseListResult> =>
          client.listBillingSpecs({ location: parsed.location }, {
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "locations_get_capabilities",
      description: "Gets the capabilities (features, quotas, regions, versions and VM sizes) for a location.",
      method: "GET",
      path: `${LOCATION_BASE}/capabilities`,
      operationId: "Locations_GetCapabilities",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(locationInputSchema, input, async (parsed): Promise<CapabilitiesResult> =>
          client.getCapabilities({ location: parsed.location }, {
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
          })
        ),
    },
    {
      name: "locations_list_usages",
      description: "Lists the usages of the subscription's limited resources for the specified location.",
      method: "GET",
      path: `${LOCATION_BASE}/usages`,
      operationId: "Locations_ListUsages",
      inputSchema: locationInputSchema,
      handler: (input) =>
        run(locationInputSchema, input, async (parsed): Promise<UsagesListResult> =>
          client.listUsages({ location: parsed.location }, {
            apiVersion: parsed.apiVersion,
            subscriptionId: parsed.subscriptionId,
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
