import { z } from "zod";
import {
  ApiError,
  Ip2WhoisClient,
  type ClientOptions,
  type WhoisLookupResult,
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

/** Semantic MCP server exposing every operation of the IP2WHOIS API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-ip2whois.com-1.0-openapi";
const SERVER_VERSION = "1.0";

/** Domain name query parameter. */
const domainSchema = z
  .string()
  .min(3)
  .max(253)
  .regex(
    /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]*[A-Za-z0-9])?)+$/,
    "domain must be a valid DNS name like example.com"
  )
  .describe("Domain name for lookup purpose, for example example.com");

/** API key query parameter. */
const keySchema = z
  .string()
  .min(1)
  .max(256)
  .refine((value) => !/[\r\n\u0000]/.test(value), "key must not contain control characters")
  .describe("IP2WHOIS API key");

/** Response format query parameter. */
const formatSchema = z
  .enum(["json", "xml"])
  .describe("Returns the API response in json (default) or xml format");

const lookupSchema = z
  .object({
    domain: domainSchema,
    key: keySchema,
    format: formatSchema.optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }], ...(isErrorPayload(data) ? { isError: true } : {}) };
}

function isErrorPayload(data: unknown): boolean {
  return typeof data === "object" && data !== null && (data as WhoisLookupResult).isError === true;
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
export function createMcpTools(client: Ip2WhoisClient): readonly McpTool[] {
  return [
    {
      name: "lookup_domain",
      description:
        "Lookup WHOIS information for a domain: registrar, registrant, admin, tech and billing contacts, name servers, creation/update/expiry dates and domain age. Optionally request the raw xml payload instead of json (GET /).",
      method: "GET",
      path: "/",
      operationId: "lookupDomain",
      inputSchema: lookupSchema,
      handler: (input) =>
        run(lookupSchema, input, async (parsed): Promise<WhoisLookupResult> =>
          client.lookup({
            domain: parsed.domain,
            key: parsed.key,
            ...(parsed.format ? { format: parsed.format } : {}),
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: Ip2WhoisClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new Ip2WhoisClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new Ip2WhoisClient());

export type { ClientOptions };
