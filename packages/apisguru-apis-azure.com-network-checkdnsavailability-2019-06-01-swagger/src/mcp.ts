import { z } from "zod";
import {
  ApiError,
  CheckDnsNameAvailabilityClient,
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

/** Semantic MCP server exposing every operation of the CheckDnsNameAvailability API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-network-checkdnsavailability-2019-06-01-swagger";
const SERVER_VERSION = "0.0.1";

const checkDnsNameAvailabilitySchema = z
  .object({
    subscriptionId: z
      .string()
      .min(1)
      .describe("The subscription credentials which uniquely identify the Microsoft Azure subscription."),
    location: z.string().min(1).describe("The location of the domain name, for example westus."),
    domainNameLabel: z
      .string()
      .regex(/^[a-z][a-z0-9-]{1,61}[a-z0-9]$/)
      .describe(
        "The domain name to be verified. It must conform to the following regular expression: ^[a-z][a-z0-9-]{1,61}[a-z0-9]$."
      ),
    apiVersion: z
      .string()
      .min(1)
      .optional()
      .describe("Client API version. Defaults to the version pinned by the SDK (2019-06-01)."),
  })
  .strict();

type CheckDnsNameAvailabilityInput = z.infer<typeof checkDnsNameAvailabilitySchema>;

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CheckDnsNameAvailabilityClient): readonly McpTool[] {
  return [
    {
      name: "check_dns_name_availability",
      description:
        "Checks whether a domain name in the cloudapp.azure.com zone is available for use within an Azure subscription and location.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/CheckDnsNameAvailability",
      operationId: "CheckDnsNameAvailability",
      inputSchema: checkDnsNameAvailabilitySchema,
      handler: (input) =>
        run(
          checkDnsNameAvailabilitySchema,
          input,
          async (parsed: CheckDnsNameAvailabilityInput): Promise<DnsNameAvailabilityResult> =>
            client.checkDnsNameAvailability({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              domainNameLabel: parsed.domainNameLabel,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CheckDnsNameAvailabilityClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CheckDnsNameAvailabilityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CheckDnsNameAvailabilityClient());
