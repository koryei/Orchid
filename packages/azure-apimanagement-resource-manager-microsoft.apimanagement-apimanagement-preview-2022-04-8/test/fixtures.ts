import type { DiagnosticCollection, DiagnosticContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "orchid-rg";
export const SERVICE_NAME = "orchid-apim";
export const DIAGNOSTIC_ID = "applicationinsights";

export const SERVICE_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}";

export const DIAGNOSTICS_TEMPLATE = `${SERVICE_TEMPLATE}/diagnostics`;
export const DIAGNOSTIC_TEMPLATE = `${DIAGNOSTICS_TEMPLATE}/{diagnosticId}`;

export const SERVICE_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}`;

export const DIAGNOSTICS_PATH = `${SERVICE_PATH}/diagnostics`;
export const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/${DIAGNOSTIC_ID}`;

export const DIAGNOSTIC: DiagnosticContract = {
  loggerId: "/subscriptions/sub/resourceGroups/rg/providers/Microsoft.ApiManagement/service/apim/loggers/appinsights",
  alwaysLog: "allErrors",
  httpCorrelationProtocol: "W3C",
  verbosity: "information",
  logClientIp: true,
  sampling: { samplingType: "fixed", percentage: 100 },
  frontend: {
    request: { headers: ["Content-Type"], body: { bytes: 1024 } },
    response: { headers: ["Content-Type"], dataMasking: { queryParams: [{ mode: "Hide", value: "api_key" }] } },
  },
};

export const DIAGNOSTIC_COLLECTION: DiagnosticCollection = {
  count: 1,
  value: [DIAGNOSTIC],
};
