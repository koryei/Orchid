import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type BulkCheckRequest,
  type BulkCheckResponse,
  type CheckParams,
  type CheckResponse,
  type ClientOptions,
  type CommonParams,
  type ListResponse,
  type ListStatementsParams,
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

/** Semantic MCP server exposing every operation of the Digital Asset Links API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-digitalassetlinks-v1-openapi";
const SERVER_VERSION = "0.0.1";

const errorCodeSchema = z.enum([
  "ERROR_CODE_UNSPECIFIED",
  "ERROR_CODE_INVALID_QUERY",
  "ERROR_CODE_FETCH_ERROR",
  "ERROR_CODE_FAILED_SSL_VALIDATION",
  "ERROR_CODE_REDIRECT",
  "ERROR_CODE_TOO_LARGE",
  "ERROR_CODE_MALFORMED_HTTP_RESPONSE",
  "ERROR_CODE_WRONG_CONTENT_TYPE",
  "ERROR_CODE_MALFORMED_CONTENT",
  "ERROR_CODE_SECURE_ASSET_INCLUDES_INSECURE",
  "ERROR_CODE_FETCH_BUDGET_EXHAUSTED",
]);

const commonSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
    accessToken: z.string().min(1).optional().describe("OAuth access token."),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
    callback: z.string().min(1).optional().describe("JSONP callback."),
    fields: z.string().min(1).optional().describe("Selector specifying which fields to include."),
    key: z.string().min(1).optional().describe("API key identifying your project."),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
    prettyPrint: z.boolean().optional().describe("Return response with indentation."),
    quotaUser: z
      .string()
      .max(40)
      .optional()
      .describe("Arbitrary string for quota purposes, at most 40 characters."),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol (raw, multipart)."),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media."),
  })
  .strict();

const certificateSchema = z
  .object({
    sha256Fingerprint: z
      .string()
      .min(1)
      .optional()
      .describe("Uppercase SHA-256 fingerprint of the certificate, colon-separated hex octets."),
  })
  .strict();

const androidAppSchema = z
  .object({
    packageName: z.string().min(1).optional().describe("Java package name, e.g. com.google.android.apps.maps."),
    certificate: certificateSchema.optional(),
  })
  .strict();

const webSchema = z
  .object({
    site: z
      .string()
      .min(1)
      .optional()
      .describe("Site URL with only scheme, fully-qualified hostname and optional port."),
  })
  .strict();

const assetSchema = z
  .object({
    androidApp: androidAppSchema.optional().describe("Set if this is an Android App asset."),
    web: webSchema.optional().describe("Set if this is a web asset."),
  })
  .strict();

const selectorSchema = z
  .object({
    androidAppPackageName: z.string().min(1).optional().describe("Android app package name."),
    androidAppCertificateSha256Fingerprint: z
      .string()
      .min(1)
      .optional()
      .describe("Uppercase SHA-256 certificate fingerprint of the Android app."),
    webSite: z.string().min(1).optional().describe("Web asset site, e.g. https://www.google.com."),
  })
  .strict();

const statementTemplateSchema = z
  .object({
    relation: z.string().min(1).optional().describe("Relationship asserted between source and target."),
    source: assetSchema.optional().describe("The source asset asserting the statement."),
    target: assetSchema.optional().describe("The target the source declares a relationship with."),
  })
  .strict();

const bulkCheckSchema = commonSchema
  .extend({
    allowGoogleInternalDataSources: z
      .boolean()
      .optional()
      .describe("Allow statements served from Google-internal data sources."),
    defaultRelation: z
      .string()
      .min(1)
      .optional()
      .describe("Relation used by any template statement that omits one."),
    defaultSource: assetSchema.optional().describe("Source used by any template statement that omits one."),
    defaultTarget: assetSchema.optional().describe("Target used by any template statement that omits one."),
    skipCacheLookup: z.boolean().optional().describe("Skip the cache lookup for every statement check."),
    statements: z
      .array(statementTemplateSchema)
      .min(1)
      .max(1000)
      .describe("Statements to check, between 1 and 1000 entries."),
  })
  .strict();

const checkSchema = commonSchema
  .extend({
    relation: z
      .string()
      .min(1)
      .optional()
      .describe("Query relation string, e.g. delegate_permission/common.handle_all_urls."),
    source: selectorSchema.optional().describe("Source asset of the directional relationship."),
    target: selectorSchema.optional().describe("Target asset of the directional relationship."),
  })
  .strict();

const listSchema = commonSchema
  .extend({
    relation: z.string().min(1).optional().describe("Only return statements matching this relation."),
    source: selectorSchema.optional().describe("Source asset whose statements should be listed."),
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

function splitCommon(parsed: CommonParams & Record<string, unknown>): {
  common: CommonParams;
  rest: Record<string, unknown>;
} {
  const {
    xgafv,
    accessToken,
    alt,
    callback,
    fields,
    key,
    oauthToken,
    prettyPrint,
    quotaUser,
    uploadProtocol,
    uploadType,
    ...rest
  } = parsed;
  return {
    common: {
      xgafv,
      accessToken,
      alt,
      callback,
      fields,
      key,
      oauthToken,
      prettyPrint,
      quotaUser,
      uploadProtocol,
      uploadType,
    },
    rest,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "assetlinks_bulk_check",
      description:
        "Send a bundle of statement checks in a single RPC to minimize latency and service load via POST /v1/assetlinks:bulkCheck. Statements need not be for the same source and/or target.",
      method: "POST",
      path: "/v1/assetlinks:bulkCheck",
      operationId: "digitalassetlinks.assetlinks.bulkCheck",
      inputSchema: bulkCheckSchema,
      handler: (input) =>
        run(bulkCheckSchema, input, async (parsed): Promise<BulkCheckResponse> => {
          const { common, rest } = splitCommon(parsed);
          const body: BulkCheckRequest = {
            allowGoogleInternalDataSources: rest.allowGoogleInternalDataSources as boolean | undefined,
            defaultRelation: rest.defaultRelation as string | undefined,
            defaultSource: rest.defaultSource as BulkCheckRequest["defaultSource"],
            defaultTarget: rest.defaultTarget as BulkCheckRequest["defaultTarget"],
            skipCacheLookup: rest.skipCacheLookup as boolean | undefined,
            statements: rest.statements as BulkCheckRequest["statements"],
          };
          return client.bulkCheck(body, common);
        }),
    },
    {
      name: "assetlinks_check",
      description:
        "Determine whether the specified (directional) relationship exists between the specified source and target assets via GET /v1/assetlinks:check.",
      method: "GET",
      path: "/v1/assetlinks:check",
      operationId: "digitalassetlinks.assetlinks.check",
      inputSchema: checkSchema,
      handler: (input) =>
        run(checkSchema, input, async (parsed): Promise<CheckResponse> => {
          const { common, rest } = splitCommon(parsed);
          const params: CheckParams = {
            ...common,
            relation: rest.relation as string | undefined,
            source: rest.source as CheckParams["source"],
            target: rest.target as CheckParams["target"],
          };
          return client.check(params);
        }),
    },
    {
      name: "statements_list",
      description:
        "Retrieve a list of all statements from a given source that match the specified target and statement string via GET /v1/statements:list.",
      method: "GET",
      path: "/v1/statements:list",
      operationId: "digitalassetlinks.statements.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ListResponse> => {
          const { common, rest } = splitCommon(parsed);
          const params: ListStatementsParams = {
            ...common,
            relation: rest.relation as string | undefined,
            source: rest.source as ListStatementsParams["source"],
          };
          return client.listStatements(params);
        }),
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

export { errorCodeSchema };
export type { ClientOptions };
