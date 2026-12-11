import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalysisDefinition,
  type ClientOptions,
  type DetectorDefinition,
  type DiagnosticAnalysis,
  type DiagnosticAnalysisCollection,
  type DiagnosticCategory,
  type DiagnosticCategoryCollection,
  type DiagnosticDetectorCollection,
  type DiagnosticDetectorResponse,
  type DetectorResponse,
  type DetectorResponseCollection,
  type TimeRangeParams,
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

/** Semantic MCP server exposing every operation of the Azure Web Diagnostics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-diagnostics-2016-03-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Hard limits that keep a hostile payload from exhausting the process. */
const MAX_INPUT_DEPTH = 6;
const MAX_INPUT_STRING = 4096;
const MAX_INPUT_KEYS = 32;
const MAX_INPUT_ITEMS = 64;
const POLLUTED_KEYS: ReadonlySet<string> = new Set(["__proto__", "constructor", "prototype"]);

const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";
const SITE = `${WEB}/sites/{siteName}`;
const SLOT = `${SITE}/slots/{slot}`;
const ENVIRONMENT = `${WEB}/hostingEnvironments/{name}`;

/** Characters that could escape a path segment, inject a header or smuggle a traversal. */
const UNSAFE_SEGMENT = /[\\/\u0000-\u001f\u007f%?#]|\.\./;

function boundedName(label: string, max = 256): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !UNSAFE_SEGMENT.test(value), { message: `${label} contains unsafe characters` })
    .describe(label);
}

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("Your Azure subscription ID, a GUID-formatted string");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group to which the resource belongs");

const siteNameSchema = boundedName("Site name");
const slotSchema = boundedName("Slot name");
const environmentNameSchema = boundedName("App Service Environment name");
const detectorNameSchema = boundedName("Detector resource name");
const diagnosticCategorySchema = boundedName("Diagnostic category name");
const analysisNameSchema = boundedName("Analysis resource name");

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version override (defaults to 2016-03-01)");

const startTimeSchema = z.string().datetime().max(64).optional().describe("Start time of the query window");
const endTimeSchema = z.string().datetime().max(64).optional().describe("End time of the query window");
const timeGrainSchema = z
  .string()
  .regex(/^PT[1-9][0-9]{0,5}[SMH]$/)
  .optional()
  .describe("Time grain, for example PT1H");

const timeRangeShape = {
  startTime: startTimeSchema,
  endTime: endTimeSchema,
  timeGrain: timeGrainSchema,
};

const siteScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  siteName: siteNameSchema,
  apiVersion: apiVersionSchema,
};

const slotScopeShape = {
  ...siteScopeShape,
  slot: slotSchema,
};

const categoryShape = {
  ...siteScopeShape,
  diagnosticCategory: diagnosticCategorySchema,
};

const slotCategoryShape = {
  ...slotScopeShape,
  diagnosticCategory: diagnosticCategorySchema,
};

const environmentScopeShape = {
  subscriptionId: subscriptionIdSchema,
  resourceGroupName: resourceGroupNameSchema,
  name: environmentNameSchema,
  apiVersion: apiVersionSchema,
};

const siteListSchema = z.object(siteScopeShape).strict();
const slotListSchema = z.object(slotScopeShape).strict();
const categoryListSchema = z.object(categoryShape).strict();
const slotCategoryListSchema = z.object(slotCategoryShape).strict();
const environmentListSchema = z.object(environmentScopeShape).strict();

const siteDetectorResponseSchema = z
  .object({
    ...siteScopeShape,
    detectorName: detectorNameSchema,
    ...timeRangeShape,
  })
  .strict();

const slotDetectorResponseSchema = z
  .object({
    ...slotScopeShape,
    detectorName: detectorNameSchema,
    ...timeRangeShape,
  })
  .strict();

const environmentDetectorResponseSchema = z
  .object({
    ...environmentScopeShape,
    detectorName: detectorNameSchema,
    ...timeRangeShape,
  })
  .strict();

const siteCategorySchema = z
  .object({
    ...categoryShape,
  })
  .strict();

const siteAnalysisSchema = z
  .object({
    ...categoryShape,
    analysisName: analysisNameSchema,
  })
  .strict();

const slotAnalysisSchema = z
  .object({
    ...slotCategoryShape,
    analysisName: analysisNameSchema,
  })
  .strict();

const siteAnalysisExecuteSchema = z
  .object({
    ...categoryShape,
    analysisName: analysisNameSchema,
    ...timeRangeShape,
  })
  .strict();

const slotAnalysisExecuteSchema = z
  .object({
    ...slotCategoryShape,
    analysisName: analysisNameSchema,
    ...timeRangeShape,
  })
  .strict();

const siteDetectorSchema = z
  .object({
    ...categoryShape,
    detectorName: detectorNameSchema,
  })
  .strict();

const slotDetectorSchema = z
  .object({
    ...slotCategoryShape,
    detectorName: detectorNameSchema,
  })
  .strict();

const siteDetectorExecuteSchema = z
  .object({
    ...categoryShape,
    detectorName: detectorNameSchema,
    ...timeRangeShape,
  })
  .strict();

const slotDetectorExecuteSchema = z
  .object({
    ...slotCategoryShape,
    detectorName: detectorNameSchema,
    ...timeRangeShape,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

/** Fixed, value-free error text: never echoes input, headers or tokens. */
function errorResult(error: unknown): McpToolResult {
  if (error instanceof ApiError) {
    return { content: [{ type: "text", text: `${error.status}: Request failed` }], isError: true };
  }
  return { content: [{ type: "text", text: "Invalid or unsafe tool input" }], isError: true };
}

/** Walk the raw input before any schema runs, refusing oversized or polluted payloads. */
function inspectInput(value: unknown, depth = 0): string | null {
  if (depth > MAX_INPUT_DEPTH) {
    return "Input nesting too deep";
  }
  if (typeof value === "string") {
    return value.length > MAX_INPUT_STRING ? "Input string too long" : null;
  }
  if (Array.isArray(value)) {
    if (value.length > MAX_INPUT_ITEMS) {
      return "Input array too long";
    }
    for (const item of value) {
      const problem = inspectInput(item, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
    return null;
  }
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value);
    if (entries.length > MAX_INPUT_KEYS) {
      return "Input object too large";
    }
    for (const [key, item] of entries) {
      if (POLLUTED_KEYS.has(key)) {
        return "Unsafe input key";
      }
      if (key.length > MAX_INPUT_STRING) {
        return "Input key too long";
      }
      const problem = inspectInput(item, depth + 1);
      if (problem !== null) {
        return problem;
      }
    }
  }
  return null;
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  if (inspectInput(input) !== null) {
    return errorResult(new Error("unsafe input"));
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error("invalid input"));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function rangeOf(parsed: TimeRangeParams): TimeRangeParams {
  return { startTime: parsed.startTime, endTime: parsed.endTime, timeGrain: parsed.timeGrain };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_hosting_environment_detector_responses",
      description: "List Hosting Environment Detector Responses.",
      method: "GET",
      path: `${ENVIRONMENT}/detectors`,
      operationId: "Diagnostics_ListHostingEnvironmentDetectorResponses",
      inputSchema: environmentListSchema,
      handler: (input) =>
        run(environmentListSchema, input, async (parsed): Promise<DetectorResponseCollection> =>
          client.listHostingEnvironmentDetectorResponses(parsed.name, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "get_hosting_environment_detector_response",
      description: "Get a Hosting Environment Detector Response.",
      method: "GET",
      path: `${ENVIRONMENT}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetHostingEnvironmentDetectorResponse",
      inputSchema: environmentDetectorResponseSchema,
      handler: (input) =>
        run(environmentDetectorResponseSchema, input, async (parsed): Promise<DetectorResponse> =>
          client.getHostingEnvironmentDetectorResponse(
            { name: parsed.name, detectorName: parsed.detectorName },
            rangeOf(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_detector_responses",
      description: "List Site Detector Responses.",
      method: "GET",
      path: `${SITE}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorResponses",
      inputSchema: siteListSchema,
      handler: (input) =>
        run(siteListSchema, input, async (parsed): Promise<DetectorResponseCollection> =>
          client.listSiteDetectorResponses({ siteName: parsed.siteName }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "get_site_detector_response",
      description: "Get a site detector response.",
      method: "GET",
      path: `${SITE}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorResponse",
      inputSchema: siteDetectorResponseSchema,
      handler: (input) =>
        run(siteDetectorResponseSchema, input, async (parsed): Promise<DetectorResponse> =>
          client.getSiteDetectorResponse(
            { siteName: parsed.siteName, detectorName: parsed.detectorName },
            rangeOf(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_diagnostic_categories",
      description: "Get the diagnostics categories of a site.",
      method: "GET",
      path: `${SITE}/diagnostics`,
      operationId: "Diagnostics_ListSiteDiagnosticCategories",
      inputSchema: siteListSchema,
      handler: (input) =>
        run(siteListSchema, input, async (parsed): Promise<DiagnosticCategoryCollection> =>
          client.listSiteDiagnosticCategories({ siteName: parsed.siteName }, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "get_site_diagnostic_category",
      description: "Get one diagnostics category of a site.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}`,
      operationId: "Diagnostics_GetSiteDiagnosticCategory",
      inputSchema: siteCategorySchema,
      handler: (input) =>
        run(siteCategorySchema, input, async (parsed): Promise<DiagnosticCategory> =>
          client.getSiteDiagnosticCategory(
            { siteName: parsed.siteName, diagnosticCategory: parsed.diagnosticCategory },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_analyses",
      description: "Get the analyses of one diagnostic category.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}/analyses`,
      operationId: "Diagnostics_ListSiteAnalyses",
      inputSchema: categoryListSchema,
      handler: (input) =>
        run(categoryListSchema, input, async (parsed): Promise<DiagnosticAnalysisCollection> =>
          client.listSiteAnalyses(
            { siteName: parsed.siteName, diagnosticCategory: parsed.diagnosticCategory },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_site_analysis",
      description: "Get one analysis of a diagnostic category.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`,
      operationId: "Diagnostics_GetSiteAnalysis",
      inputSchema: siteAnalysisSchema,
      handler: (input) =>
        run(siteAnalysisSchema, input, async (parsed): Promise<DiagnosticAnalysis> =>
          client.getSiteAnalysis(
            {
              siteName: parsed.siteName,
              diagnosticCategory: parsed.diagnosticCategory,
              analysisName: parsed.analysisName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "execute_site_analysis",
      description: "Execute one analysis over an optional time window.",
      method: "POST",
      path: `${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`,
      operationId: "Diagnostics_ExecuteSiteAnalysis",
      inputSchema: siteAnalysisExecuteSchema,
      handler: (input) =>
        run(siteAnalysisExecuteSchema, input, async (parsed): Promise<DiagnosticAnalysis> =>
          client.executeSiteAnalysis(
            {
              siteName: parsed.siteName,
              diagnosticCategory: parsed.diagnosticCategory,
              analysisName: parsed.analysisName,
            },
            rangeOf(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_detectors",
      description: "Get the detectors of one diagnostic category.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}/detectors`,
      operationId: "Diagnostics_ListSiteDetectors",
      inputSchema: categoryListSchema,
      handler: (input) =>
        run(categoryListSchema, input, async (parsed): Promise<DiagnosticDetectorCollection> =>
          client.listSiteDetectors(
            { siteName: parsed.siteName, diagnosticCategory: parsed.diagnosticCategory },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_site_detector",
      description: "Get one detector of a diagnostic category.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetector",
      inputSchema: siteDetectorSchema,
      handler: (input) =>
        run(siteDetectorSchema, input, async (parsed): Promise<DiagnosticDetectorCollection> =>
          client.getSiteDetector(
            {
              siteName: parsed.siteName,
              diagnosticCategory: parsed.diagnosticCategory,
              detectorName: parsed.detectorName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "execute_site_detector",
      description: "Execute one detector over an optional time window.",
      method: "POST",
      path: `${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`,
      operationId: "Diagnostics_ExecuteSiteDetector",
      inputSchema: siteDetectorExecuteSchema,
      handler: (input) =>
        run(siteDetectorExecuteSchema, input, async (parsed): Promise<DiagnosticDetectorResponse> =>
          client.executeSiteDetector(
            {
              siteName: parsed.siteName,
              diagnosticCategory: parsed.diagnosticCategory,
              detectorName: parsed.detectorName,
            },
            rangeOf(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_detector_responses_slot",
      description: "List Site Detector Responses for one deployment slot.",
      method: "GET",
      path: `${SLOT}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorResponsesSlot",
      inputSchema: slotListSchema,
      handler: (input) =>
        run(slotListSchema, input, async (parsed): Promise<DetectorResponseCollection> =>
          client.listSiteDetectorResponsesSlot(
            { siteName: parsed.siteName, slot: parsed.slot },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_site_detector_response_slot",
      description: "Get a site detector response for one deployment slot.",
      method: "GET",
      path: `${SLOT}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorResponseSlot",
      inputSchema: slotDetectorResponseSchema,
      handler: (input) =>
        run(slotDetectorResponseSchema, input, async (parsed): Promise<DetectorResponse> =>
          client.getSiteDetectorResponseSlot(
            { siteName: parsed.siteName, slot: parsed.slot, detectorName: parsed.detectorName },
            rangeOf(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_diagnostic_categories_slot",
      description: "Get the diagnostics categories of a deployment slot.",
      method: "GET",
      path: `${SLOT}/diagnostics`,
      operationId: "Diagnostics_ListSiteDiagnosticCategoriesSlot",
      inputSchema: slotListSchema,
      handler: (input) =>
        run(slotListSchema, input, async (parsed): Promise<DiagnosticCategoryCollection> =>
          client.listSiteDiagnosticCategoriesSlot(
            { siteName: parsed.siteName, slot: parsed.slot },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_site_diagnostic_category_slot",
      description: "Get one diagnostics category of a deployment slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}`,
      operationId: "Diagnostics_GetSiteDiagnosticCategorySlot",
      inputSchema: slotCategoryListSchema,
      handler: (input) =>
        run(slotCategoryListSchema, input, async (parsed): Promise<DiagnosticCategory> =>
          client.getSiteDiagnosticCategorySlot(
            {
              siteName: parsed.siteName,
              slot: parsed.slot,
              diagnosticCategory: parsed.diagnosticCategory,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_analyses_slot",
      description: "Get the analyses of one diagnostic category on a slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses`,
      operationId: "Diagnostics_ListSiteAnalysesSlot",
      inputSchema: slotCategoryListSchema,
      handler: (input) =>
        run(slotCategoryListSchema, input, async (parsed): Promise<DiagnosticAnalysisCollection> =>
          client.listSiteAnalysesSlot(
            {
              siteName: parsed.siteName,
              slot: parsed.slot,
              diagnosticCategory: parsed.diagnosticCategory,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_site_analysis_slot",
      description: "Get one analysis of a diagnostic category on a slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`,
      operationId: "Diagnostics_GetSiteAnalysisSlot",
      inputSchema: slotAnalysisSchema,
      handler: (input) =>
        run(slotAnalysisSchema, input, async (parsed): Promise<DiagnosticAnalysis> =>
          client.getSiteAnalysisSlot(
            {
              siteName: parsed.siteName,
              slot: parsed.slot,
              diagnosticCategory: parsed.diagnosticCategory,
              analysisName: parsed.analysisName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "execute_site_analysis_slot",
      description: "Execute one analysis on a slot over an optional time window.",
      method: "POST",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`,
      operationId: "Diagnostics_ExecuteSiteAnalysisSlot",
      inputSchema: slotAnalysisExecuteSchema,
      handler: (input) =>
        run(slotAnalysisExecuteSchema, input, async (parsed): Promise<DiagnosticAnalysis> =>
          client.executeSiteAnalysisSlot(
            {
              siteName: parsed.siteName,
              slot: parsed.slot,
              diagnosticCategory: parsed.diagnosticCategory,
              analysisName: parsed.analysisName,
            },
            rangeOf(parsed),
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "list_site_detectors_slot",
      description: "Get the detectors of one diagnostic category on a slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorsSlot",
      inputSchema: slotCategoryListSchema,
      handler: (input) =>
        run(slotCategoryListSchema, input, async (parsed): Promise<DiagnosticDetectorCollection> =>
          client.listSiteDetectorsSlot(
            {
              siteName: parsed.siteName,
              slot: parsed.slot,
              diagnosticCategory: parsed.diagnosticCategory,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "get_site_detector_slot",
      description: "Get one detector of a diagnostic category on a slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorSlot",
      inputSchema: slotDetectorSchema,
      handler: (input) =>
        run(slotDetectorSchema, input, async (parsed): Promise<DiagnosticDetectorCollection> =>
          client.getSiteDetectorSlot(
            {
              siteName: parsed.siteName,
              slot: parsed.slot,
              diagnosticCategory: parsed.diagnosticCategory,
              detectorName: parsed.detectorName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "execute_site_detector_slot",
      description: "Execute one detector on a slot over an optional time window.",
      method: "POST",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`,
      operationId: "Diagnostics_ExecuteSiteDetectorSlot",
      inputSchema: slotDetectorExecuteSchema,
      handler: (input) =>
        run(slotDetectorExecuteSchema, input, async (parsed): Promise<DiagnosticDetectorResponse> =>
          client.executeSiteDetectorSlot(
            {
              siteName: parsed.siteName,
              slot: parsed.slot,
              diagnosticCategory: parsed.diagnosticCategory,
              detectorName: parsed.detectorName,
            },
            rangeOf(parsed),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type {
  AnalysisDefinition,
  ClientOptions,
  DetectorDefinition,
  DiagnosticAnalysis,
  DiagnosticAnalysisCollection,
  DiagnosticCategory,
  DiagnosticCategoryCollection,
  DiagnosticDetectorCollection,
  DiagnosticDetectorResponse,
  DetectorResponse,
  DetectorResponseCollection,
};
