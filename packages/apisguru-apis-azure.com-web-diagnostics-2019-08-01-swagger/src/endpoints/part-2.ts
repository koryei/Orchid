import type { EndpointSpec } from "../types";

const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";
const SITE = `${WEB}/sites/{siteName}`;
const CATEGORY = `${SITE}/diagnostics/{diagnosticCategory}`;

/** Site diagnostic-category analysis and detector operations. */
export const PART_2: readonly EndpointSpec[] = [
  {
    method: "POST",
    path: `${CATEGORY}/analyses/{analysisName}/execute`,
    operationId: "Diagnostics_ExecuteSiteAnalysis",
  },
  { method: "GET", path: `${CATEGORY}/detectors`, operationId: "Diagnostics_ListSiteDetectors" },
  {
    method: "GET",
    path: `${CATEGORY}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetector",
  },
  {
    method: "POST",
    path: `${CATEGORY}/detectors/{detectorName}/execute`,
    operationId: "Diagnostics_ExecuteSiteDetector",
  },
];
