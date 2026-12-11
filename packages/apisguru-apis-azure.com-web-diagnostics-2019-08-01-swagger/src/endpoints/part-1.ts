import type { EndpointSpec } from "../types";

const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";
const ENV = `${WEB}/hostingEnvironments/{name}`;
const SITE = `${WEB}/sites/{siteName}`;
const CATEGORY = `${SITE}/diagnostics/{diagnosticCategory}`;

/** Hosting-environment and top-level site diagnostic operations. */
export const PART_1: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: `${ENV}/detectors`,
    operationId: "Diagnostics_ListHostingEnvironmentDetectorResponses",
  },
  {
    method: "GET",
    path: `${ENV}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetHostingEnvironmentDetectorResponse",
  },
  { method: "GET", path: `${SITE}/detectors`, operationId: "Diagnostics_ListSiteDetectorResponses" },
  {
    method: "GET",
    path: `${SITE}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetectorResponse",
  },
  { method: "GET", path: `${SITE}/diagnostics`, operationId: "Diagnostics_ListSiteDiagnosticCategories" },
  { method: "GET", path: CATEGORY, operationId: "Diagnostics_GetSiteDiagnosticCategory" },
  { method: "GET", path: `${CATEGORY}/analyses`, operationId: "Diagnostics_ListSiteAnalyses" },
  {
    method: "GET",
    path: `${CATEGORY}/analyses/{analysisName}`,
    operationId: "Diagnostics_GetSiteAnalysis",
  },
];
