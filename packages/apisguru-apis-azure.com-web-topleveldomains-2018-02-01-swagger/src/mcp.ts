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

const SERVER_NAME = "apisguru-apis-azure.com-web-topleveldomains-2018-02-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.DomainRegistration/topLevelDomains";
const DOMAIN_PATH = `${COLLECTION_PATH}/{name}`;
const AGREEMENTS_PATH = `${DOMAIN_PATH}/listAgreements`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2018-02-01");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Your Azure subscription ID (GUID-formatted string)");

const nameSchema = z.string().min(1).describe("Name of the top-level domain, e.g. com");

const agreementOptionSchema = z
  .object({
    forTransfer: z
      .boolean()
      .optional()
      .describe("If true, include agreements for domain transfer as well"),
    includePrivacy: z
      .boolean()
      .optional()
      .describe("If true, include agreements for domain privacy as well"),
  })
  .strict()
  .describe("Domain agreement options");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const getSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: nameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listAgreementsSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    name: nameSchema,
    agreementOption: agreementOptionSchema,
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
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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
        "Get all top-level domains supported for registration from GET " +
        `${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "TopLevelDomains_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<TopLevelDomainCollection> =>
          client.topLevelDomainsList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "top_level_domains_get",
      description: `Get details of a top-level domain from GET ${DOMAIN_PATH}.`,
      method: "GET",
      path: DOMAIN_PATH,
      operationId: "TopLevelDomains_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<TopLevelDomain> =>
          client.topLevelDomainsGet({
            subscriptionId: parsed.subscriptionId,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "top_level_domains_list_agreements",
      description:
        "Gets all legal agreements that a user needs to accept before purchasing a domain from POST " +
        `${AGREEMENTS_PATH}.`,
      method: "POST",
      path: AGREEMENTS_PATH,
      operationId: "TopLevelDomains_ListAgreements",
      inputSchema: listAgreementsSchema,
      handler: (input) =>
        run(listAgreementsSchema, input, async (parsed): Promise<TldLegalAgreementCollection> =>
          client.topLevelDomainsListAgreements({
            subscriptionId: parsed.subscriptionId,
            name: parsed.name,
            agreementOption: parsed.agreementOption,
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
