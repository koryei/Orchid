import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CommonParams,
  type CrawledUrl,
  type Empty,
  type Finding,
  type FindingTypeStats,
  type ListCrawledUrlsResponse,
  type ListFindingTypeStatsResponse,
  type ListFindingsResponse,
  type ListScanConfigsResponse,
  type ListScanRunsResponse,
  type ScanConfig,
  type ScanRun,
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

/** Semantic MCP server exposing every operation of the Web Security Scanner API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-websecurityscanner-v1alpha-openapi";
const SERVER_VERSION = "0.0.1";

const commonSchema = z
  .object({
    xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
    accessToken: z.string().min(1).optional().describe("OAuth access token"),
    alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response"),
    callback: z.string().min(1).optional().describe("JSONP callback"),
    fields: z.string().min(1).optional().describe("Partial response field selector"),
    key: z.string().min(1).optional().describe("API key"),
    oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Pretty-print the response"),
    quotaUser: z.string().max(40).optional().describe("Quota bucket identifier"),
    uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
    uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  })
  .strict();

const pagingSchema = z
  .object({
    pageSize: z.number().int().positive().optional().describe("Maximum results per page"),
    pageToken: z.string().min(1).optional().describe("Token for the next page of results"),
  })
  .strict();

const nameSchema = z.object({ name: z.string().min(1) }).strict();
const parentSchema = z.object({ parent: z.string().min(1) }).strict();

const scanConfigBodySchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    startingUrls: z.array(z.string()).optional(),
    blacklistPatterns: z.array(z.string()).optional(),
    maxQps: z.number().int().optional(),
    userAgent: z
      .enum(["USER_AGENT_UNSPECIFIED", "CHROME_LINUX", "CHROME_ANDROID", "SAFARI_IPHONE"])
      .optional(),
    targetPlatforms: z
      .array(
        z.enum(["TARGET_PLATFORM_UNSPECIFIED", "APP_ENGINE", "COMPUTE", "CLOUD_RUN", "CLOUD_FUNCTIONS"])
      )
      .optional(),
    schedule: z
      .object({ scheduleTime: z.string().optional(), intervalDurationDays: z.number().int().optional() })
      .strict()
      .optional(),
    authentication: z
      .object({
        customAccount: z
          .object({ loginUrl: z.string().optional(), username: z.string().optional(), password: z.string().optional() })
          .strict()
          .optional(),
        googleAccount: z
          .object({ username: z.string().optional(), password: z.string().optional() })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const deleteScanConfigSchema = nameSchema.extend({ common: commonSchema.optional() }).strict();

const getFindingSchema = nameSchema.extend({ common: commonSchema.optional() }).strict();

const patchScanConfigSchema = nameSchema
  .extend({
    body: scanConfigBodySchema,
    updateMask: z.string().min(1).optional().describe("FieldMask selecting the fields to update"),
    common: commonSchema.optional(),
  })
  .strict();

const startScanRunSchema = nameSchema.extend({ common: commonSchema.optional() }).strict();

const stopScanRunSchema = nameSchema.extend({ common: commonSchema.optional() }).strict();

const listCrawledUrlsSchema = parentSchema
  .extend({ ...pagingSchema.shape, common: commonSchema.optional() })
  .strict();

const listFindingTypeStatsSchema = parentSchema.extend({ common: commonSchema.optional() }).strict();

const listFindingsSchema = parentSchema
  .extend({
    filter: z
      .string()
      .min(1)
      .optional()
      .describe("Filter expression, e.g. finding_type=XSS_ERROR"),
    ...pagingSchema.shape,
    common: commonSchema.optional(),
  })
  .strict();

const listScanConfigsSchema = parentSchema
  .extend({ ...pagingSchema.shape, common: commonSchema.optional() })
  .strict();

const createScanConfigSchema = parentSchema
  .extend({ body: scanConfigBodySchema, common: commonSchema.optional() })
  .strict();

const listScanRunsSchema = parentSchema
  .extend({ ...pagingSchema.shape, common: commonSchema.optional() })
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
      name: "delete_scan_config",
      description:
        "Deletes an existing ScanConfig and its child resources from DELETE /v1alpha/{name}.",
      method: "DELETE",
      path: "/v1alpha/{name}",
      operationId: "websecurityscanner.projects.scanConfigs.delete",
      inputSchema: deleteScanConfigSchema,
      handler: (input) =>
        run(deleteScanConfigSchema, input, async (parsed): Promise<Empty> =>
          client.deleteScanConfig(parsed.name, { common: parsed.common as CommonParams | undefined })
        ),
    },
    {
      name: "get_finding",
      description:
        "Gets a single Finding by resource name from GET /v1alpha/{name}.",
      method: "GET",
      path: "/v1alpha/{name}",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.get",
      inputSchema: getFindingSchema,
      handler: (input) =>
        run(getFindingSchema, input, async (parsed): Promise<Finding> =>
          client.getFinding(parsed.name, { common: parsed.common as CommonParams | undefined })
        ),
    },
    {
      name: "patch_scan_config",
      description:
        "Updates a ScanConfig (partial update via updateMask) through PATCH /v1alpha/{name}.",
      method: "PATCH",
      path: "/v1alpha/{name}",
      operationId: "websecurityscanner.projects.scanConfigs.patch",
      inputSchema: patchScanConfigSchema,
      handler: (input) =>
        run(patchScanConfigSchema, input, async (parsed): Promise<ScanConfig> =>
          client.patchScanConfig(parsed.name, parsed.body as ScanConfig, {
            updateMask: parsed.updateMask,
            common: parsed.common as CommonParams | undefined,
          })
        ),
    },
    {
      name: "start_scan_run",
      description:
        "Starts a ScanRun according to the given ScanConfig via POST /v1alpha/{name}:start.",
      method: "POST",
      path: "/v1alpha/{name}:start",
      operationId: "websecurityscanner.projects.scanConfigs.start",
      inputSchema: startScanRunSchema,
      handler: (input) =>
        run(startScanRunSchema, input, async (parsed): Promise<ScanRun> =>
          client.startScanRun(parsed.name, {}, { common: parsed.common as CommonParams | undefined })
        ),
    },
    {
      name: "stop_scan_run",
      description: "Stops a ScanRun and returns the stopped run via POST /v1alpha/{name}:stop.",
      method: "POST",
      path: "/v1alpha/{name}:stop",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.stop",
      inputSchema: stopScanRunSchema,
      handler: (input) =>
        run(stopScanRunSchema, input, async (parsed): Promise<ScanRun> =>
          client.stopScanRun(parsed.name, {}, { common: parsed.common as CommonParams | undefined })
        ),
    },
    {
      name: "list_crawled_urls",
      description:
        "Lists CrawledUrls under a given ScanRun from GET /v1alpha/{parent}/crawledUrls.",
      method: "GET",
      path: "/v1alpha/{parent}/crawledUrls",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.crawledUrls.list",
      inputSchema: listCrawledUrlsSchema,
      handler: (input) =>
        run(listCrawledUrlsSchema, input, async (parsed): Promise<ListCrawledUrlsResponse> =>
          client.listCrawledUrls(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            common: parsed.common as CommonParams | undefined,
          })
        ),
    },
    {
      name: "list_finding_type_stats",
      description:
        "Lists FindingTypeStats under a given ScanRun from GET /v1alpha/{parent}/findingTypeStats.",
      method: "GET",
      path: "/v1alpha/{parent}/findingTypeStats",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findingTypeStats.list",
      inputSchema: listFindingTypeStatsSchema,
      handler: (input) =>
        run(listFindingTypeStatsSchema, input, async (parsed): Promise<ListFindingTypeStatsResponse> =>
          client.listFindingTypeStats(parsed.parent, { common: parsed.common as CommonParams | undefined })
        ),
    },
    {
      name: "list_findings",
      description:
        "Lists Findings under a given ScanRun from GET /v1alpha/{parent}/findings, optionally filtered.",
      method: "GET",
      path: "/v1alpha/{parent}/findings",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.list",
      inputSchema: listFindingsSchema,
      handler: (input) =>
        run(listFindingsSchema, input, async (parsed): Promise<ListFindingsResponse> =>
          client.listFindings(parsed.parent, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            common: parsed.common as CommonParams | undefined,
          })
        ),
    },
    {
      name: "list_scan_configs",
      description: "Lists ScanConfigs under a given project from GET /v1alpha/{parent}/scanConfigs.",
      method: "GET",
      path: "/v1alpha/{parent}/scanConfigs",
      operationId: "websecurityscanner.projects.scanConfigs.list",
      inputSchema: listScanConfigsSchema,
      handler: (input) =>
        run(listScanConfigsSchema, input, async (parsed): Promise<ListScanConfigsResponse> =>
          client.listScanConfigs(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            common: parsed.common as CommonParams | undefined,
          })
        ),
    },
    {
      name: "create_scan_config",
      description: "Creates a new ScanConfig via POST /v1alpha/{parent}/scanConfigs.",
      method: "POST",
      path: "/v1alpha/{parent}/scanConfigs",
      operationId: "websecurityscanner.projects.scanConfigs.create",
      inputSchema: createScanConfigSchema,
      handler: (input) =>
        run(createScanConfigSchema, input, async (parsed): Promise<ScanConfig> =>
          client.createScanConfig(parsed.parent, parsed.body as ScanConfig, {
            common: parsed.common as CommonParams | undefined,
          })
        ),
    },
    {
      name: "list_scan_runs",
      description:
        "Lists ScanRuns under a given ScanConfig in descending stop-time order from GET /v1alpha/{parent}/scanRuns.",
      method: "GET",
      path: "/v1alpha/{parent}/scanRuns",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.list",
      inputSchema: listScanRunsSchema,
      handler: (input) =>
        run(listScanRunsSchema, input, async (parsed): Promise<ListScanRunsResponse> =>
          client.listScanRuns(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            common: parsed.common as CommonParams | undefined,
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

export type { ClientOptions, CrawledUrl, FindingTypeStats };
