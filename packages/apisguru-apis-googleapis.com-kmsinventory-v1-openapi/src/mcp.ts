import { z } from "zod";
import {
  ApiError,
  KmsInventoryClient,
  type ClientOptions,
  type CryptoKey,
  type ListCryptoKeysResponse,
  type ProtectedResource,
  type ProtectedResourcesSummary,
  type SearchProtectedResourcesResponse,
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

/** Semantic MCP server exposing every operation of the Cloud KMS Inventory API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-kmsinventory-v1-openapi";
const SERVER_VERSION = "v1";

/**
 * Google resource name (`projects/p/locations/l/keyRings/r/cryptoKeys/k`,
 * `organizations/123`). Slashes separate segments; traversal is rejected.
 */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(512)
    .regex(
      /^[A-Za-z0-9._~@:-]+(\/[A-Za-z0-9._~@:-]+)*$/,
      `${label} must be a Google resource name`
    )
    .describe(`${label} (example: ${example})`);

const commonQueryFields = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector for partial response fields."),
  key: z.string().optional().describe("API key identifying the calling project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z
    .string()
    .max(40)
    .optional()
    .describe("Arbitrary string used for quota accounting."),
  upload_protocol: z.string().optional().describe("Upload protocol (raw, multipart)."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const summarySchema = z
  .object({
    name: resourceName(
      "name",
      "projects/test-project/locations/us/keyRings/test-keyring/cryptoKeys/test-key"
    ),
    ...commonQueryFields,
  })
  .strict();

const listCryptoKeysSchema = z
  .object({
    parent: resourceName("parent", "projects/test-project"),
    pageSize: z.number().int().min(0).max(1000).optional().describe("Maximum number of keys."),
    pageToken: z.string().optional().describe("Token for the next page of results."),
    ...commonQueryFields,
  })
  .strict();

const searchProtectedResourcesSchema = z
  .object({
    scope: resourceName("scope", "organizations/123"),
    cryptoKey: resourceName(
      "cryptoKey",
      "projects/p/locations/l/keyRings/r/cryptoKeys/k"
    ).describe("Required by the API: the CryptoKey whose protected resources are searched."),
    pageSize: z
      .number()
      .int()
      .min(0)
      .max(500)
      .optional()
      .describe("Maximum number of resources to return."),
    pageToken: z.string().optional().describe("Token for the next page of results."),
    resourceTypes: z
      .array(z.string().min(1))
      .optional()
      .describe("Resource type filters; regular expressions are supported."),
    ...commonQueryFields,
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
export function createMcpTools(client: KmsInventoryClient): readonly McpTool[] {
  return [
    {
      name: "get_protected_resources_summary",
      description:
        "Return aggregate information (resource counts by cloud product, location and type) about the resources protected by a Cloud KMS CryptoKey.",
      method: "GET",
      path: "/v1/{name}/protectedResourcesSummary",
      operationId:
        "kmsinventory.projects.locations.keyRings.cryptoKeys.getProtectedResourcesSummary",
      inputSchema: summarySchema,
      handler: (input) =>
        run(
          summarySchema,
          input,
          async (parsed): Promise<ProtectedResourcesSummary> => {
            const { name, ...query } = parsed;
            return client.getProtectedResourcesSummary({ name, ...query });
          }
        ),
    },
    {
      name: "list_crypto_keys",
      description:
        "List the cryptographic keys managed by Cloud KMS in a Cloud project, with optional pagination.",
      method: "GET",
      path: "/v1/{parent}/cryptoKeys",
      operationId: "kmsinventory.projects.cryptoKeys.list",
      inputSchema: listCryptoKeysSchema,
      handler: (input) =>
        run(listCryptoKeysSchema, input, async (parsed): Promise<ListCryptoKeysResponse> => {
          const { parent, ...query } = parsed;
          return client.listCryptoKeys({ parent, ...query });
        }),
    },
    {
      name: "search_protected_resources",
      description:
        "Search metadata about the resources protected by a Cloud KMS CryptoKey in a Cloud organization, filtered by resource types.",
      method: "GET",
      path: "/v1/{scope}/protectedResources:search",
      operationId: "kmsinventory.organizations.protectedResources.search",
      inputSchema: searchProtectedResourcesSchema,
      handler: (input) =>
        run(
          searchProtectedResourcesSchema,
          input,
          async (parsed): Promise<SearchProtectedResourcesResponse> => {
            const { scope, ...query } = parsed;
            return client.searchProtectedResources({ scope, ...query });
          }
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: KmsInventoryClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new KmsInventoryClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new KmsInventoryClient());

export type { ClientOptions, CryptoKey, ProtectedResource };
