import { z } from "zod";
import { ApiError, OrchidClient } from "./client";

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

/** Semantic MCP server exposing every operation of the API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-websecurityscanner-v1beta-openapi";
const SERVER_VERSION = "0.1.0";

/** Query parameters shared by every Google API method. */
const STD_FIELDS = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().min(1).optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response."),
  callback: z.string().min(1).optional().describe("JSONP callback name."),
  fields: z.string().min(1).optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().min(1).optional().describe("API key identifying the project."),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns the response with indentations and line breaks."),
  quotaUser: z.string().min(1).optional().describe("Opaque quota bucket string of at most 40 characters."),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol, e.g. raw or multipart."),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol for media uploads."),
};

const resourceName = (label: string) => z.string().min(1).describe(label);

const customAccountSchema = z
  .object({
    loginUrl: z.string().min(1).optional().describe("Login form URL of the website."),
    password: z.string().min(1).optional().describe("Password of the custom account (input only)."),
    username: z.string().min(1).optional().describe("User name of the custom account."),
  })
  .strict();

const googleAccountSchema = z
  .object({
    password: z.string().min(1).optional().describe("Password of the Google account (input only)."),
    username: z.string().min(1).optional().describe("User name of the Google account."),
  })
  .strict();

const iapCredentialSchema = z
  .object({
    iapTestServiceAccountInfo: z
      .object({
        targetAudienceClientId: resourceName("OAuth2 client ID of the IAP protected resource.").optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const authenticationSchema = z
  .object({
    customAccount: customAccountSchema.optional().describe("Authentication using a custom account."),
    googleAccount: googleAccountSchema.optional().describe("Authentication using a Google account (deprecated)."),
    iapCredential: iapCredentialSchema.optional().describe("Authentication using Identity-Aware-Proxy."),
  })
  .strict();

const scheduleSchema = z
  .object({
    intervalDurationDays: z.number().int().optional().describe("Days between executions."),
    scheduleTime: z.string().min(1).optional().describe("Timestamp of the next scheduled run."),
  })
  .strict();

/** Request body accepted by the ScanConfig write methods. */
const scanConfigSchema = z
  .object({
    authentication: authenticationSchema.optional(),
    blacklistPatterns: z.array(z.string().min(1)).optional().describe("Excluded URL patterns."),
    displayName: z.string().min(1).optional().describe("User provided display name of the ScanConfig."),
    exportToSecurityCommandCenter: z
      .enum(["EXPORT_TO_SECURITY_COMMAND_CENTER_UNSPECIFIED", "ENABLED", "DISABLED"])
      .optional(),
    ignoreHttpStatusErrors: z.boolean().optional().describe("Keep scanning despite HTTP error codes."),
    maxQps: z.number().int().min(5).max(20).optional().describe("Maximum QPS during scanning (5-20)."),
    name: z.string().min(1).optional().describe("Resource name projects/{projectId}/scanConfigs/{scanConfigId}."),
    riskLevel: z.enum(["RISK_LEVEL_UNSPECIFIED", "NORMAL", "LOW"]).optional(),
    schedule: scheduleSchema.optional(),
    startingUrls: z.array(z.string().min(1)).optional().describe("Starting URLs for the scan."),
    staticIpScan: z.boolean().optional().describe("Access applications from static IP addresses."),
    targetPlatforms: z
      .array(z.enum(["TARGET_PLATFORM_UNSPECIFIED", "APP_ENGINE", "COMPUTE", "CLOUD_RUN", "CLOUD_FUNCTIONS"]))
      .optional(),
    userAgent: z.enum(["USER_AGENT_UNSPECIFIED", "CHROME_LINUX", "CHROME_ANDROID", "SAFARI_IPHONE"]).optional(),
  })
  .strict();

const deleteScanConfigSchema = z
  .object({
    name: resourceName("Required. projects/{projectId}/scanConfigs/{scanConfigId} to delete."),
    ...STD_FIELDS,
  })
  .strict();

const getFindingSchema = z
  .object({
    name: resourceName("Required. .../scanRuns/{scanRunId}/findings/{findingId} to return."),
    ...STD_FIELDS,
  })
  .strict();

const patchScanConfigSchema = z
  .object({
    name: resourceName("Resource name projects/{projectId}/scanConfigs/{scanConfigId}."),
    updateMask: z.string().min(1).optional().describe("Field mask applied to the ScanConfig."),
    body: scanConfigSchema.describe("ScanConfig fields to write."),
    ...STD_FIELDS,
  })
  .strict();

const startScanConfigSchema = z
  .object({
    name: resourceName("Required. projects/{projectId}/scanConfigs/{scanConfigId} to start."),
    body: z.object({}).strict().optional().describe("StartScanRunRequest (empty)."),
    ...STD_FIELDS,
  })
  .strict();

const stopScanRunSchema = z
  .object({
    name: resourceName("Required. .../scanRuns/{scanRunId} to stop."),
    body: z.object({}).strict().optional().describe("StopScanRunRequest (empty)."),
    ...STD_FIELDS,
  })
  .strict();

const listCrawledUrlsSchema = z
  .object({
    parent: resourceName("Required. Scan run resource name."),
    pageSize: z.number().int().positive().optional().describe("Maximum number of CrawledUrls to return."),
    pageToken: z.string().min(1).optional().describe("Token from a previous List request."),
    ...STD_FIELDS,
  })
  .strict();

const listFindingTypeStatsSchema = z
  .object({
    parent: resourceName("Required. Scan run resource name."),
    ...STD_FIELDS,
  })
  .strict();

const listFindingsSchema = z
  .object({
    parent: resourceName("Required. Scan run resource name."),
    filter: z.string().min(1).optional().describe("Filter expression, e.g. finding_type=SQL_INJECTION."),
    pageSize: z.number().int().positive().optional().describe("Maximum number of Findings to return."),
    pageToken: z.string().min(1).optional().describe("Token from a previous List request."),
    ...STD_FIELDS,
  })
  .strict();

const listScanConfigsSchema = z
  .object({
    parent: resourceName("Required. Project resource name projects/{projectId}."),
    pageSize: z.number().int().positive().optional().describe("Maximum number of ScanConfigs to return."),
    pageToken: z.string().min(1).optional().describe("Token from a previous List request."),
    ...STD_FIELDS,
  })
  .strict();

const createScanConfigSchema = z
  .object({
    parent: resourceName("Required. Project resource name projects/{projectId}."),
    body: scanConfigSchema.describe("ScanConfig resource to create."),
    ...STD_FIELDS,
  })
  .strict();

const listScanRunsSchema = z
  .object({
    parent: resourceName("Required. Scan config resource name."),
    pageSize: z.number().int().positive().optional().describe("Maximum number of ScanRuns to return."),
    pageToken: z.string().min(1).optional().describe("Token from a previous List request."),
    ...STD_FIELDS,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "{}" : typeof data === "string" ? data : JSON.stringify(data);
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

async function run<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): Promise<McpToolResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function makeTool<Schema extends z.ZodTypeAny>(config: {
  name: string;
  description: string;
  method: string;
  path: string;
  operationId: string;
  inputSchema: Schema;
  execute: (parsed: z.infer<Schema>) => Promise<unknown>;
}): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: config.inputSchema,
    handler: (input) => run(config.inputSchema, input, config.execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "delete_scan_config",
      description: "Deletes an existing ScanConfig and its child resources (DELETE /v1beta/{name}).",
      method: "DELETE",
      path: "/v1beta/{name}",
      operationId: "websecurityscanner.projects.scanConfigs.delete",
      inputSchema: deleteScanConfigSchema,
      execute: (parsed) => client.deleteScanConfig(parsed),
    }),
    makeTool({
      name: "get_finding",
      description: "Gets a single Finding by resource name (GET /v1beta/{name}).",
      method: "GET",
      path: "/v1beta/{name}",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.get",
      inputSchema: getFindingSchema,
      execute: (parsed) => client.getFinding(parsed),
    }),
    makeTool({
      name: "patch_scan_config",
      description: "Updates a ScanConfig, supporting partial updates via updateMask (PATCH /v1beta/{name}).",
      method: "PATCH",
      path: "/v1beta/{name}",
      operationId: "websecurityscanner.projects.scanConfigs.patch",
      inputSchema: patchScanConfigSchema,
      execute: (parsed) => {
        const { body, ...params } = parsed;
        return client.patchScanConfig(params, body);
      },
    }),
    makeTool({
      name: "start_scan_config",
      description: "Starts a ScanRun according to the given ScanConfig (POST /v1beta/{name}:start).",
      method: "POST",
      path: "/v1beta/{name}:start",
      operationId: "websecurityscanner.projects.scanConfigs.start",
      inputSchema: startScanConfigSchema,
      execute: (parsed) => {
        const { body, ...params } = parsed;
        return client.startScanConfig(params, body ?? {});
      },
    }),
    makeTool({
      name: "stop_scan_run",
      description: "Stops a ScanRun and returns the stopped run (POST /v1beta/{name}:stop).",
      method: "POST",
      path: "/v1beta/{name}:stop",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.stop",
      inputSchema: stopScanRunSchema,
      execute: (parsed) => {
        const { body, ...params } = parsed;
        return client.stopScanRun(params, body ?? {});
      },
    }),
    makeTool({
      name: "list_crawled_urls",
      description: "Lists CrawledUrls under a given ScanRun (GET /v1beta/{parent}/crawledUrls).",
      method: "GET",
      path: "/v1beta/{parent}/crawledUrls",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.crawledUrls.list",
      inputSchema: listCrawledUrlsSchema,
      execute: (parsed) => client.listCrawledUrls(parsed),
    }),
    makeTool({
      name: "list_finding_type_stats",
      description: "Lists all FindingTypeStats under a given ScanRun (GET /v1beta/{parent}/findingTypeStats).",
      method: "GET",
      path: "/v1beta/{parent}/findingTypeStats",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findingTypeStats.list",
      inputSchema: listFindingTypeStatsSchema,
      execute: (parsed) => client.listFindingTypeStats(parsed),
    }),
    makeTool({
      name: "list_findings",
      description: "Lists Findings under a given ScanRun with an optional filter (GET /v1beta/{parent}/findings).",
      method: "GET",
      path: "/v1beta/{parent}/findings",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.findings.list",
      inputSchema: listFindingsSchema,
      execute: (parsed) => client.listFindings(parsed),
    }),
    makeTool({
      name: "list_scan_configs",
      description: "Lists ScanConfigs under a given project (GET /v1beta/{parent}/scanConfigs).",
      method: "GET",
      path: "/v1beta/{parent}/scanConfigs",
      operationId: "websecurityscanner.projects.scanConfigs.list",
      inputSchema: listScanConfigsSchema,
      execute: (parsed) => client.listScanConfigs(parsed),
    }),
    makeTool({
      name: "create_scan_config",
      description: "Creates a new ScanConfig under a project (POST /v1beta/{parent}/scanConfigs).",
      method: "POST",
      path: "/v1beta/{parent}/scanConfigs",
      operationId: "websecurityscanner.projects.scanConfigs.create",
      inputSchema: createScanConfigSchema,
      execute: (parsed) => {
        const { body, ...params } = parsed;
        return client.createScanConfig(params, body);
      },
    }),
    makeTool({
      name: "list_scan_runs",
      description: "Lists ScanRuns under a given ScanConfig (GET /v1beta/{parent}/scanRuns).",
      method: "GET",
      path: "/v1beta/{parent}/scanRuns",
      operationId: "websecurityscanner.projects.scanConfigs.scanRuns.list",
      inputSchema: listScanRunsSchema,
      execute: (parsed) => client.listScanRuns(parsed),
    }),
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
