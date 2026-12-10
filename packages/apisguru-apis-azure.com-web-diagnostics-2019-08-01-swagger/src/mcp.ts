import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Diagnostics API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-web-diagnostics-2019-08-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionId = z
  .string()
  .min(1)
  .describe("Azure subscription id (GUID formatted string)");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("Name of the resource group to which the resource belongs");
const siteName = z.string().min(1).describe("Site (web app) name");
const slot = z.string().min(1).describe("Deployment slot name, e.g. staging");
const envName = z.string().min(1).describe("App Service Environment name");
const detectorName = z.string().min(1).describe("Detector resource name, e.g. runtimeavailability");
const diagnosticCategory = z.string().min(1).describe("Diagnostic category, e.g. availability");
const analysisName = z.string().min(1).describe("Analysis resource name, e.g. appanalysis");
const startTime = z.string().min(1).optional().describe("Start time (ISO-8601 date-time)");
const endTime = z.string().min(1).optional().describe("End time (ISO-8601 date-time)");
const timeGrain = z
  .string()
  .regex(/^PT[1-9][0-9]+[SMH]$/)
  .optional()
  .describe("Time grain, e.g. PT1H");

const scopeFields = { subscriptionId, resourceGroupName };
const siteFields = { ...scopeFields, siteName };
const slotFields = { ...siteFields, slot };
const rangeFields = { startTime, endTime, timeGrain };

const envScopeSchema = z.object({ ...scopeFields, name: envName }).strict();
const envDetectorSchema = z.object({ ...scopeFields, name: envName, detectorName }).strict();
const envDetectorRangeSchema = z
  .object({ ...scopeFields, name: envName, detectorName, ...rangeFields })
  .strict();
const siteScopeSchema = z.object(siteFields).strict();
const siteDetectorSchema = z.object({ ...siteFields, detectorName }).strict();
const siteDetectorRangeSchema = z.object({ ...siteFields, detectorName, ...rangeFields }).strict();
const categorySchema = z.object({ ...siteFields, diagnosticCategory }).strict();
const analysisSchema = z.object({ ...siteFields, diagnosticCategory, analysisName }).strict();
const analysisRangeSchema = z
  .object({ ...siteFields, diagnosticCategory, analysisName, ...rangeFields })
  .strict();
const detectorSchema = z.object({ ...siteFields, diagnosticCategory, detectorName }).strict();
const detectorRangeSchema = z
  .object({ ...siteFields, diagnosticCategory, detectorName, ...rangeFields })
  .strict();
const slotScopeSchema = z.object(slotFields).strict();
const slotDetectorSchema = z.object({ ...slotFields, detectorName }).strict();
const slotDetectorRangeSchema = z.object({ ...slotFields, detectorName, ...rangeFields }).strict();
const slotCategorySchema = z.object({ ...slotFields, diagnosticCategory }).strict();
const slotAnalysisSchema = z.object({ ...slotFields, diagnosticCategory, analysisName }).strict();
const slotAnalysisRangeSchema = z
  .object({ ...slotFields, diagnosticCategory, analysisName, ...rangeFields })
  .strict();
const slotDetectorByCategorySchema = z
  .object({ ...slotFields, diagnosticCategory, detectorName })
  .strict();
const slotDetectorByCategoryRangeSchema = z
  .object({ ...slotFields, diagnosticCategory, detectorName, ...rangeFields })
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

const ENV = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/hostingEnvironments/{name}";
const SITE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web/sites/{siteName}";
const SLOT = `${SITE}/slots/{slot}`;
const CATEGORY = `${SITE}/diagnostics/{diagnosticCategory}`;
const SLOT_CATEGORY = `${SLOT}/diagnostics/{diagnosticCategory}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_hosting_environment_detector_responses",
      description:
        "List Hosting Environment Detector Responses for an App Service Environment (GET hostingEnvironments/{name}/detectors).",
      method: "GET",
      path: `${ENV}/detectors`,
      operationId: "Diagnostics_ListHostingEnvironmentDetectorResponses",
      inputSchema: envScopeSchema,
      handler: (input) =>
        run(envScopeSchema, input, (parsed) => client.listHostingEnvironmentDetectorResponses(parsed)),
    },
    {
      name: "get_hosting_environment_detector_response",
      description:
        "Get one Hosting Environment Detector Response, optionally bounded by startTime/endTime/timeGrain (GET hostingEnvironments/{name}/detectors/{detectorName}).",
      method: "GET",
      path: `${ENV}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetHostingEnvironmentDetectorResponse",
      inputSchema: envDetectorRangeSchema,
      handler: (input) =>
        run(envDetectorRangeSchema, input, (parsed) => client.getHostingEnvironmentDetectorResponse(parsed)),
    },
    {
      name: "list_site_detector_responses",
      description: "List Site Detector Responses for a web app (GET sites/{siteName}/detectors).",
      method: "GET",
      path: `${SITE}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorResponses",
      inputSchema: siteScopeSchema,
      handler: (input) => run(siteScopeSchema, input, (parsed) => client.listSiteDetectorResponses(parsed)),
    },
    {
      name: "get_site_detector_response",
      description:
        "Get one Site Detector Response, optionally bounded by startTime/endTime/timeGrain (GET sites/{siteName}/detectors/{detectorName}).",
      method: "GET",
      path: `${SITE}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorResponse",
      inputSchema: siteDetectorRangeSchema,
      handler: (input) =>
        run(siteDetectorRangeSchema, input, (parsed) => client.getSiteDetectorResponse(parsed)),
    },
    {
      name: "list_site_diagnostic_categories",
      description: "List the diagnostic categories of a web app (GET sites/{siteName}/diagnostics).",
      method: "GET",
      path: `${SITE}/diagnostics`,
      operationId: "Diagnostics_ListSiteDiagnosticCategories",
      inputSchema: siteScopeSchema,
      handler: (input) =>
        run(siteScopeSchema, input, (parsed) => client.listSiteDiagnosticCategories(parsed)),
    },
    {
      name: "get_site_diagnostic_category",
      description:
        "Get one diagnostic category of a web app (GET sites/{siteName}/diagnostics/{diagnosticCategory}).",
      method: "GET",
      path: CATEGORY,
      operationId: "Diagnostics_GetSiteDiagnosticCategory",
      inputSchema: categorySchema,
      handler: (input) =>
        run(categorySchema, input, (parsed) => client.getSiteDiagnosticCategory(parsed)),
    },
    {
      name: "list_site_analyses",
      description:
        "List analyses available for a diagnostic category (GET sites/{siteName}/diagnostics/{diagnosticCategory}/analyses).",
      method: "GET",
      path: `${CATEGORY}/analyses`,
      operationId: "Diagnostics_ListSiteAnalyses",
      inputSchema: categorySchema,
      handler: (input) => run(categorySchema, input, (parsed) => client.listSiteAnalyses(parsed)),
    },
    {
      name: "get_site_analysis",
      description:
        "Get one analysis definition (GET sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}).",
      method: "GET",
      path: `${CATEGORY}/analyses/{analysisName}`,
      operationId: "Diagnostics_GetSiteAnalysis",
      inputSchema: analysisSchema,
      handler: (input) => run(analysisSchema, input, (parsed) => client.getSiteAnalysis(parsed)),
    },
    {
      name: "execute_site_analysis",
      description:
        "Execute an analysis over a time window (POST sites/{siteName}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute).",
      method: "POST",
      path: `${CATEGORY}/analyses/{analysisName}/execute`,
      operationId: "Diagnostics_ExecuteSiteAnalysis",
      inputSchema: analysisRangeSchema,
      handler: (input) => run(analysisRangeSchema, input, (parsed) => client.executeSiteAnalysis(parsed)),
    },
    {
      name: "list_site_detectors",
      description:
        "List detectors available for a diagnostic category (GET sites/{siteName}/diagnostics/{diagnosticCategory}/detectors).",
      method: "GET",
      path: `${CATEGORY}/detectors`,
      operationId: "Diagnostics_ListSiteDetectors",
      inputSchema: categorySchema,
      handler: (input) => run(categorySchema, input, (parsed) => client.listSiteDetectors(parsed)),
    },
    {
      name: "get_site_detector",
      description:
        "Get one detector definition (GET sites/{siteName}/diagnostics/{diagnosticCategory}/detectors/{detectorName}).",
      method: "GET",
      path: `${CATEGORY}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetector",
      inputSchema: detectorSchema,
      handler: (input) => run(detectorSchema, input, (parsed) => client.getSiteDetector(parsed)),
    },
    {
      name: "execute_site_detector",
      description:
        "Execute a detector over a time window (POST sites/{siteName}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute).",
      method: "POST",
      path: `${CATEGORY}/detectors/{detectorName}/execute`,
      operationId: "Diagnostics_ExecuteSiteDetector",
      inputSchema: detectorRangeSchema,
      handler: (input) => run(detectorRangeSchema, input, (parsed) => client.executeSiteDetector(parsed)),
    },
    {
      name: "list_site_detector_responses_slot",
      description: "List Site Detector Responses for a deployment slot (GET sites/{siteName}/slots/{slot}/detectors).",
      method: "GET",
      path: `${SLOT}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorResponsesSlot",
      inputSchema: slotScopeSchema,
      handler: (input) =>
        run(slotScopeSchema, input, (parsed) => client.listSiteDetectorResponsesSlot(parsed)),
    },
    {
      name: "get_site_detector_response_slot",
      description:
        "Get one slot Detector Response, optionally bounded by startTime/endTime/timeGrain (GET sites/{siteName}/slots/{slot}/detectors/{detectorName}).",
      method: "GET",
      path: `${SLOT}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorResponseSlot",
      inputSchema: slotDetectorRangeSchema,
      handler: (input) =>
        run(slotDetectorRangeSchema, input, (parsed) => client.getSiteDetectorResponseSlot(parsed)),
    },
    {
      name: "list_site_diagnostic_categories_slot",
      description: "List the diagnostic categories of a slot (GET sites/{siteName}/slots/{slot}/diagnostics).",
      method: "GET",
      path: `${SLOT}/diagnostics`,
      operationId: "Diagnostics_ListSiteDiagnosticCategoriesSlot",
      inputSchema: slotScopeSchema,
      handler: (input) =>
        run(slotScopeSchema, input, (parsed) => client.listSiteDiagnosticCategoriesSlot(parsed)),
    },
    {
      name: "get_site_diagnostic_category_slot",
      description:
        "Get one diagnostic category of a slot (GET sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}).",
      method: "GET",
      path: SLOT_CATEGORY,
      operationId: "Diagnostics_GetSiteDiagnosticCategorySlot",
      inputSchema: slotCategorySchema,
      handler: (input) =>
        run(slotCategorySchema, input, (parsed) => client.getSiteDiagnosticCategorySlot(parsed)),
    },
    {
      name: "list_site_analyses_slot",
      description:
        "List analyses for a slot diagnostic category (GET sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses).",
      method: "GET",
      path: `${SLOT_CATEGORY}/analyses`,
      operationId: "Diagnostics_ListSiteAnalysesSlot",
      inputSchema: slotCategorySchema,
      handler: (input) => run(slotCategorySchema, input, (parsed) => client.listSiteAnalysesSlot(parsed)),
    },
    {
      name: "get_site_analysis_slot",
      description:
        "Get one slot analysis definition (GET sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}).",
      method: "GET",
      path: `${SLOT_CATEGORY}/analyses/{analysisName}`,
      operationId: "Diagnostics_GetSiteAnalysisSlot",
      inputSchema: slotAnalysisSchema,
      handler: (input) => run(slotAnalysisSchema, input, (parsed) => client.getSiteAnalysisSlot(parsed)),
    },
    {
      name: "execute_site_analysis_slot",
      description:
        "Execute a slot analysis over a time window (POST sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute).",
      method: "POST",
      path: `${SLOT_CATEGORY}/analyses/{analysisName}/execute`,
      operationId: "Diagnostics_ExecuteSiteAnalysisSlot",
      inputSchema: slotAnalysisRangeSchema,
      handler: (input) =>
        run(slotAnalysisRangeSchema, input, (parsed) => client.executeSiteAnalysisSlot(parsed)),
    },
    {
      name: "list_site_detectors_slot",
      description:
        "List detectors for a slot diagnostic category (GET sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors).",
      method: "GET",
      path: `${SLOT_CATEGORY}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorsSlot",
      inputSchema: slotCategorySchema,
      handler: (input) => run(slotCategorySchema, input, (parsed) => client.listSiteDetectorsSlot(parsed)),
    },
    {
      name: "get_site_detector_slot",
      description:
        "Get one slot detector definition (GET sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}).",
      method: "GET",
      path: `${SLOT_CATEGORY}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorSlot",
      inputSchema: slotDetectorByCategorySchema,
      handler: (input) =>
        run(slotDetectorByCategorySchema, input, (parsed) => client.getSiteDetectorSlot(parsed)),
    },
    {
      name: "execute_site_detector_slot",
      description:
        "Execute a slot detector over a time window (POST sites/{siteName}/slots/{slot}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute).",
      method: "POST",
      path: `${SLOT_CATEGORY}/detectors/{detectorName}/execute`,
      operationId: "Diagnostics_ExecuteSiteDetectorSlot",
      inputSchema: slotDetectorByCategoryRangeSchema,
      handler: (input) =>
        run(slotDetectorByCategoryRangeSchema, input, (parsed) => client.executeSiteDetectorSlot(parsed)),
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
