import type { EndpointSpec } from "../types";

const WEB = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Web";
const SITE = `${WEB}/sites/{siteName}`;
const SLOT = `${SITE}/slots/{slot}`;
const SLOT_CATEGORY = `${SLOT}/diagnostics/{diagnosticCategory}`;

/** Deployment-slot diagnostic operations. */
export const PART_3: readonly EndpointSpec[] = [
  { method: "GET", path: `${SLOT}/detectors`, operationId: "Diagnostics_ListSiteDetectorResponsesSlot" },
  {
    method: "GET",
    path: `${SLOT}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetectorResponseSlot",
  },
  {
    method: "GET",
    path: `${SLOT}/diagnostics`,
    operationId: "Diagnostics_ListSiteDiagnosticCategoriesSlot",
  },
  { method: "GET", path: SLOT_CATEGORY, operationId: "Diagnostics_GetSiteDiagnosticCategorySlot" },
  { method: "GET", path: `${SLOT_CATEGORY}/analyses`, operationId: "Diagnostics_ListSiteAnalysesSlot" },
  {
    method: "GET",
    path: `${SLOT_CATEGORY}/analyses/{analysisName}`,
    operationId: "Diagnostics_GetSiteAnalysisSlot",
  },
  {
    method: "POST",
    path: `${SLOT_CATEGORY}/analyses/{analysisName}/execute`,
    operationId: "Diagnostics_ExecuteSiteAnalysisSlot",
  },
  { method: "GET", path: `${SLOT_CATEGORY}/detectors`, operationId: "Diagnostics_ListSiteDetectorsSlot" },
  {
    method: "GET",
    path: `${SLOT_CATEGORY}/detectors/{detectorName}`,
    operationId: "Diagnostics_GetSiteDetectorSlot",
  },
  {
    method: "POST",
    path: `${SLOT_CATEGORY}/detectors/{detectorName}/execute`,
    operationId: "Diagnostics_ExecuteSiteDetectorSlot",
  },
];
