import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type TldLegalAgreementCollection,
  type TopLevelDomain,
  type TopLevelDomainCollection,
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

/** Semantic MCP server exposing every operation of the TopLevelDomains API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-topleveldomains-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Your Azure subscription ID (GUID-formatted string)");

const tldNameSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Name of the top-level domain, for example com, net or co.uk");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: z.string().min(1).optional().describe("Override the api-version query value"),
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: tldNameSchema,
    apiVersion: z.string().min(1).optional().describe("Override the api-version query value"),
  })
  .strict();

const listAgreementsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: tldNameSchema,
    includePrivacy: z
      .boolean()
      .optional()
      .describe("When true the agreement list also includes domain privacy agreements"),
    forTransfer: z
      .boolean()
      .optional()
      .describe("When true the agreement list also includes domain transfer agreements"),
    apiVersion: z.string().min(1).optional().describe("Override the api-version query value"),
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
      name: "top_level_domains_list",
      description:
        "Get all top-level domains supported for registration in an Azure subscription (TopLevelDomains_List).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains",
      operationId: "TopLevelDomains_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<TopLevelDomainCollection> =>
          client.listTopLevelDomains(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "top_level_domains_get",
      description: "Get details of a single top-level domain by name (TopLevelDomains_Get).",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}",
      operationId: "TopLevelDomains_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<TopLevelDomain> =>
          client.getTopLevelDomain(parsed.subscriptionId, parsed.name, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "top_level_domains_list_agreements",
      description:
        "Get all legal agreements that a user must accept before purchasing a domain in a top-level domain (TopLevelDomains_ListAgreements).",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}/listAgreements",
      operationId: "TopLevelDomains_ListAgreements",
      inputSchema: listAgreementsSchema,
      handler: (input) =>
        run(listAgreementsSchema, input, async (parsed): Promise<TldLegalAgreementCollection> =>
          client.listTopLevelDomainAgreements(
            parsed.subscriptionId,
            parsed.name,
            { includePrivacy: parsed.includePrivacy, forTransfer: parsed.forTransfer },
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
