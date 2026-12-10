import type { DiagnosticCollection, DiagnosticContract } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";

export const SERVICE_BASE = `/subscriptions/${SUB_ID}/resourceGroups/rg1/providers/Microsoft.ApiManagement/service/apimService1`;

export const TEMPLATES = {
  diagnostics:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics",
  diagnostic:
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.ApiManagement/service/{serviceName}/diagnostics/{diagnosticId}",
} as const;

export const DIAGNOSTIC_PATH = `${SERVICE_BASE}/diagnostics/applicationinsights`;

export const DIAGNOSTIC: DiagnosticContract = {
  id: DIAGNOSTIC_PATH,
  name: "applicationinsights",
  type: "Microsoft.ApiManagement/service/diagnostics",
  properties: {
    loggerId: `${SERVICE_BASE}/loggers/application-insights`,
    alwaysLog: "allErrors",
    httpCorrelationProtocol: "W3C",
    verbosity: "information",
    logClientIp: true,
    sampling: { samplingType: "fixed", percentage: 50 },
    frontend: {
      request: { headers: ["Content-type"], body: { bytes: 512 } },
      response: { headers: ["Content-type"], body: { bytes: 512 } },
    },
    backend: {
      request: { headers: ["Content-type"], body: { bytes: 512 } },
      response: { headers: ["Content-type"], body: { bytes: 512 } },
    },
  },
};

export const DIAGNOSTIC_COLLECTION: DiagnosticCollection = {
  nextLink: "",
  value: [DIAGNOSTIC],
};

export const SERVICE = { subscriptionId: SUB_ID, resourceGroupName: "rg1", serviceName: "apimService1" } as const;
