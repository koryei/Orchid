import { z } from "zod";
import {
  ApiError,
  TopLevelDomainsClient,
  type TldLegalAgreementCollection,
  type TopLevelDomain,
  type TopLevelDomainAgreementOption,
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

/** Semantic MCP server exposing every operation of the Top Level Domains API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-topleveldomains-2015-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID. This is a GUID-formatted string.");
const topLevelDomainNameSchema = z
  .string()
  .min(1)
  .describe("Name of the top-level domain, for example com or co.uk.");

const agreementOptionSchema: z.ZodType<TopLevelDomainAgreementOption> = z
  .object({
    forTransfer: z
      .boolean()
      .optional()
      .describe("If true, the list of agreements also includes agreements for domain transfer."),
    includePrivacy: z
      .boolean()
      .optional()
      .describe("If true, the list of agreements also includes agreements for domain privacy."),
  })
  .strict();

const listSchema = z.object({ subscriptionId: subscriptionIdSchema }).strict();

const getSchema = z
  .object({ subscriptionId: subscriptionIdSchema, name: topLevelDomainNameSchema })
  .strict();

const listAgreementsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: topLevelDomainNameSchema,
    body: agreementOptionSchema.describe("Domain agreement options."),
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
export function createMcpTools(client: TopLevelDomainsClient): readonly McpTool[] {
  return [
    {
      name: "top_level_domains_list",
      description: "Get all top-level domains supported for registration.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains",
      operationId: "TopLevelDomains_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(
          listSchema,
          input,
          async (parsed): Promise<TopLevelDomainCollection> => client.listTopLevelDomains(parsed.subscriptionId)
        ),
    },
    {
      name: "top_level_domains_get",
      description: "Get details of a top-level domain.",
      method: "GET",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}",
      operationId: "TopLevelDomains_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(
          getSchema,
          input,
          async (parsed): Promise<TopLevelDomain> => client.getTopLevelDomain(parsed.subscriptionId, parsed.name)
        ),
    },
    {
      name: "top_level_domains_list_agreements",
      description: "Gets all legal agreements that user needs to accept before purchasing a domain.",
      method: "POST",
      path: "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains/{name}/listAgreements",
      operationId: "TopLevelDomains_ListAgreements",
      inputSchema: listAgreementsSchema,
      handler: (input) =>
        run(
          listAgreementsSchema,
          input,
          async (parsed): Promise<TldLegalAgreementCollection> =>
            client.listTopLevelDomainAgreements(parsed.subscriptionId, parsed.name, parsed.body)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TopLevelDomainsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TopLevelDomainsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TopLevelDomainsClient());
