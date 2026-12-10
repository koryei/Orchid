import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DnsNameAvailabilityResult,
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

/** Semantic MCP server exposing every operation of the DNS availability API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-checkdnsavailability-2015-06-15-swagger";
const SERVER_VERSION = "2015.6.15";

const checkDnsNameAvailabilitySchema = z
  .object({
    location: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9._-]+$/)
      .describe("The location of the domain name, e.g. westus"),
    subscriptionId: z
      .string()
      .min(1)
      .regex(/^[A-Za-z0-9._-]+$/)
      .optional()
      .describe("Azure subscription id; falls back to the client default"),
    domainNameLabel: z
      .string()
      .regex(/^[a-z][a-z0-9-]{1,61}[a-z0-9]$/)
      .optional()
      .describe(
        "The domain name to be verified. It must conform to the regular expression ^[a-z][a-z0-9-]{1,61}[a-z0-9]$."
      ),
    apiVersion: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional()
      .describe("Client API version, e.g. 2015-06-15"),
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
      name: "check_dns_name_availability",
      description:
        "Checks whether a domain name in the cloudapp.net zone is available for use via GET /subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
      operationId: "CheckDnsNameAvailability",
      inputSchema: checkDnsNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkDnsNameAvailabilitySchema,
          input,
          async (parsed): Promise<DnsNameAvailabilityResult> => client.checkDnsNameAvailability(parsed)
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

const DEFAULT_SUBSCRIPTION_ID = "00000000-0000-0000-0000-000000000000";

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(
  new OrchidClient({ subscriptionId: DEFAULT_SUBSCRIPTION_ID })
);

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(
  new OrchidClient({ subscriptionId: DEFAULT_SUBSCRIPTION_ID })
);

export type { ClientOptions };
