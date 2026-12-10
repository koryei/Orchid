import { z } from "zod";
import { WebDiagnosticsClient, type ClientOptions } from "./client.js";

const subscriptionId = z.string().min(1).describe("Your Azure subscription ID (GUID-formatted).");
const resourceGroupName = z
  .string()
  .min(1)
  .max(90)
  .describe("Name of the resource group to which the resource belongs.");
const siteName = z.string().min(1).describe("Site name.");
const slot = z.string().min(1).describe("Slot name.");
const detectorName = z.string().min(1).describe("Detector resource name.");
const diagnosticCategory = z.string().min(1).describe("Diagnostic category name.");
const analysisName = z.string().min(1).describe("Analysis resource name.");
const hostingEnvironmentName = z.string().min(1).describe("App Service Environment name.");
const startTime = z.string().datetime().optional().describe("Start time (ISO 8601 date-time).");
const endTime = z.string().datetime().optional().describe("End time (ISO 8601 date-time).");
const timeGrain = z
  .string()
  .regex(/^PT[1-9][0-9]+[SMH]$/)
  .optional()
  .describe("Time grain, e.g. PT1H, PT5M, PT1S.");

const scope = { subscriptionId, resourceGroupName };
const siteScope = { ...scope, siteName };
const slotScope = { ...siteScope, slot };
const timeRange = { startTime, endTime, timeGrain };
const categoryScope = { ...siteScope, diagnosticCategory };
const slotCategoryScope = { ...slotScope, diagnosticCategory };
const detectorScope = { ...categoryScope, detectorName };
const slotDetectorScope = { ...slotCategoryScope, detectorName };

export const EnvDetectorsListInput = z.object({ ...scope, name: hostingEnvironmentName }).strict();
export const EnvDetectorGetInput = z
  .object({ ...scope, name: hostingEnvironmentName, detectorName, ...timeRange })
  .strict();
export const SiteDetectorsListInput = z.object({ ...siteScope }).strict();
export const SiteDetectorGetInput = z.object({ ...siteScope, detectorName, ...timeRange }).strict();
export const SiteCategoriesListInput = z.object({ ...siteScope }).strict();
export const SiteCategoryGetInput = z.object({ ...categoryScope }).strict();
export const SiteAnalysesListInput = z.object({ ...categoryScope }).strict();
export const SiteAnalysisGetInput = z.object({ ...categoryScope, analysisName }).strict();
export const SiteAnalysisExecuteInput = z.object({ ...categoryScope, analysisName, ...timeRange }).strict();
export const SiteDetectorsByCategoryListInput = z.object({ ...categoryScope }).strict();
export const SiteDetectorByCategoryGetInput = z.object({ ...detectorScope }).strict();
export const SiteDetectorExecuteInput = z.object({ ...detectorScope, ...timeRange }).strict();
export const SlotDetectorsListInput = z.object({ ...slotScope }).strict();
export const SlotDetectorGetInput = z.object({ ...slotScope, detectorName, ...timeRange }).strict();
export const SlotCategoriesListInput = z.object({ ...slotScope }).strict();
export const SlotCategoryGetInput = z.object({ ...slotCategoryScope }).strict();
export const SlotAnalysesListInput = z.object({ ...slotCategoryScope }).strict();
export const SlotAnalysisGetInput = z.object({ ...slotCategoryScope, analysisName }).strict();
export const SlotAnalysisExecuteInput = z
  .object({ ...slotCategoryScope, analysisName, ...timeRange })
  .strict();
export const SlotDetectorsByCategoryListInput = z.object({ ...slotCategoryScope }).strict();
export const SlotDetectorByCategoryGetInput = z.object({ ...slotDetectorScope }).strict();
export const SlotDetectorExecuteInput = z.object({ ...slotDetectorScope, ...timeRange }).strict();

export interface McpTool<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<TOutput>;
}

const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";
const SITE = `${WEB}/sites/{siteName}`;
const SLOT = `${SITE}/slots/{slot}`;

export function createTools(options: ClientOptions = {}): McpTool<unknown, unknown>[] {
  const client = new WebDiagnosticsClient(options);
  return [
    {
      name: "web_diagnostics_hosting_environment_detectors_list",
      description: "List Hosting Environment Detector Responses for an App Service Environment.",
      method: "GET",
      path: `${WEB}/hostingEnvironments/{name}/detectors`,
      operationId: "Diagnostics_ListHostingEnvironmentDetectorResponses",
      inputSchema: EnvDetectorsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EnvDetectorsListInput.parse(input);
        return client.listHostingEnvironmentDetectorResponses(parsed);
      },
    },
    {
      name: "web_diagnostics_hosting_environment_detector_get",
      description: "Get a Hosting Environment Detector Response for an App Service Environment.",
      method: "GET",
      path: `${WEB}/hostingEnvironments/{name}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetHostingEnvironmentDetectorResponse",
      inputSchema: EnvDetectorGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = EnvDetectorGetInput.parse(input);
        return client.getHostingEnvironmentDetectorResponse(parsed);
      },
    },
    {
      name: "web_diagnostics_site_detectors_list",
      description: "List Site Detector Responses for a site.",
      method: "GET",
      path: `${SITE}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorResponses",
      inputSchema: SiteDetectorsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteDetectorsListInput.parse(input);
        return client.listSiteDetectorResponses(parsed);
      },
    },
    {
      name: "web_diagnostics_site_detector_get",
      description: "Get a site detector response.",
      method: "GET",
      path: `${SITE}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorResponse",
      inputSchema: SiteDetectorGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteDetectorGetInput.parse(input);
        return client.getSiteDetectorResponse(parsed);
      },
    },
    {
      name: "web_diagnostics_site_categories_list",
      description: "Get the diagnostic categories available for a site.",
      method: "GET",
      path: `${SITE}/diagnostics`,
      operationId: "Diagnostics_ListSiteDiagnosticCategories",
      inputSchema: SiteCategoriesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteCategoriesListInput.parse(input);
        return client.listSiteDiagnosticCategories(parsed);
      },
    },
    {
      name: "web_diagnostics_site_category_get",
      description: "Get a single diagnostic category for a site.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}`,
      operationId: "Diagnostics_GetSiteDiagnosticCategory",
      inputSchema: SiteCategoryGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteCategoryGetInput.parse(input);
        return client.getSiteDiagnosticCategory(parsed);
      },
    },
    {
      name: "web_diagnostics_site_analyses_list",
      description: "Get the analyses available under a diagnostic category.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}/analyses`,
      operationId: "Diagnostics_ListSiteAnalyses",
      inputSchema: SiteAnalysesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteAnalysesListInput.parse(input);
        return client.listSiteAnalyses(parsed);
      },
    },
    {
      name: "web_diagnostics_site_analysis_get",
      description: "Get a single analysis under a diagnostic category.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`,
      operationId: "Diagnostics_GetSiteAnalysis",
      inputSchema: SiteAnalysisGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteAnalysisGetInput.parse(input);
        return client.getSiteAnalysis(parsed);
      },
    },
    {
      name: "web_diagnostics_site_analysis_execute",
      description: "Execute an analysis for a site over an optional time range.",
      method: "POST",
      path: `${SITE}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`,
      operationId: "Diagnostics_ExecuteSiteAnalysis",
      inputSchema: SiteAnalysisExecuteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteAnalysisExecuteInput.parse(input);
        return client.executeSiteAnalysis(parsed);
      },
    },
    {
      name: "web_diagnostics_site_category_detectors_list",
      description: "Get the detectors under a diagnostic category for a site.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}/detectors`,
      operationId: "Diagnostics_ListSiteDetectors",
      inputSchema: SiteDetectorsByCategoryListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteDetectorsByCategoryListInput.parse(input);
        return client.listSiteDetectors(parsed);
      },
    },
    {
      name: "web_diagnostics_site_category_detector_get",
      description: "Get a detector under a diagnostic category for a site.",
      method: "GET",
      path: `${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetector",
      inputSchema: SiteDetectorByCategoryGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteDetectorByCategoryGetInput.parse(input);
        return client.getSiteDetector(parsed);
      },
    },
    {
      name: "web_diagnostics_site_detector_execute",
      description: "Execute a detector under a diagnostic category for a site.",
      method: "POST",
      path: `${SITE}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`,
      operationId: "Diagnostics_ExecuteSiteDetector",
      inputSchema: SiteDetectorExecuteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SiteDetectorExecuteInput.parse(input);
        return client.executeSiteDetector(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_detectors_list",
      description: "List Site Detector Responses for a deployment slot.",
      method: "GET",
      path: `${SLOT}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorResponsesSlot",
      inputSchema: SlotDetectorsListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotDetectorsListInput.parse(input);
        return client.listSiteDetectorResponsesSlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_detector_get",
      description: "Get a site detector response for a deployment slot.",
      method: "GET",
      path: `${SLOT}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorResponseSlot",
      inputSchema: SlotDetectorGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotDetectorGetInput.parse(input);
        return client.getSiteDetectorResponseSlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_categories_list",
      description: "Get the diagnostic categories available for a deployment slot.",
      method: "GET",
      path: `${SLOT}/diagnostics`,
      operationId: "Diagnostics_ListSiteDiagnosticCategoriesSlot",
      inputSchema: SlotCategoriesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotCategoriesListInput.parse(input);
        return client.listSiteDiagnosticCategoriesSlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_category_get",
      description: "Get a single diagnostic category for a deployment slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}`,
      operationId: "Diagnostics_GetSiteDiagnosticCategorySlot",
      inputSchema: SlotCategoryGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotCategoryGetInput.parse(input);
        return client.getSiteDiagnosticCategorySlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_analyses_list",
      description: "Get the analyses available under a diagnostic category for a slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses`,
      operationId: "Diagnostics_ListSiteAnalysesSlot",
      inputSchema: SlotAnalysesListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotAnalysesListInput.parse(input);
        return client.listSiteAnalysesSlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_analysis_get",
      description: "Get a single analysis under a diagnostic category for a slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}`,
      operationId: "Diagnostics_GetSiteAnalysisSlot",
      inputSchema: SlotAnalysisGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotAnalysisGetInput.parse(input);
        return client.getSiteAnalysisSlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_analysis_execute",
      description: "Execute an analysis for a deployment slot over an optional time range.",
      method: "POST",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/analyses/{analysisName}/execute`,
      operationId: "Diagnostics_ExecuteSiteAnalysisSlot",
      inputSchema: SlotAnalysisExecuteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotAnalysisExecuteInput.parse(input);
        return client.executeSiteAnalysisSlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_category_detectors_list",
      description: "Get the detectors under a diagnostic category for a slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors`,
      operationId: "Diagnostics_ListSiteDetectorsSlot",
      inputSchema: SlotDetectorsByCategoryListInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotDetectorsByCategoryListInput.parse(input);
        return client.listSiteDetectorsSlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_category_detector_get",
      description: "Get a detector under a diagnostic category for a slot.",
      method: "GET",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}`,
      operationId: "Diagnostics_GetSiteDetectorSlot",
      inputSchema: SlotDetectorByCategoryGetInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotDetectorByCategoryGetInput.parse(input);
        return client.getSiteDetectorSlot(parsed);
      },
    },
    {
      name: "web_diagnostics_slot_detector_execute",
      description: "Execute a detector under a diagnostic category for a slot.",
      method: "POST",
      path: `${SLOT}/diagnostics/{diagnosticCategory}/detectors/{detectorName}/execute`,
      operationId: "Diagnostics_ExecuteSiteDetectorSlot",
      inputSchema: SlotDetectorExecuteInput,
      handler: async (input: unknown): Promise<unknown> => {
        const parsed = SlotDetectorExecuteInput.parse(input);
        return client.executeSiteDetectorSlot(parsed);
      },
    },
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown, unknown>[] = createTools();

export function findTool(name: string): McpTool<unknown, unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}
