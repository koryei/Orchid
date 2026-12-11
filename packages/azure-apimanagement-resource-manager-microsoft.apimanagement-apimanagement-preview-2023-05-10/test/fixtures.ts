import type { DiagnosticCollection, DiagnosticContract, DiagnosticParameters } from "../src/client";

export const SUB_ID = "d18d258f-bdba-4de1-8b51-e79d6c181d5e";
export const RESOURCE_GROUP = "rg1";
export const SERVICE_NAME = "apimService1";
export const DIAGNOSTIC_ID = "applicationinsights";
export const API_VERSION = "2023-05-01-preview";

export const DIAGNOSTICS_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/diagnostics`;
export const DIAGNOSTIC_PATH = `${DIAGNOSTICS_PATH}/${DIAGNOSTIC_ID}`;

export const DIAGNOSTIC: DiagnosticContract = {
  id: DIAGNOSTIC_PATH,
  name: DIAGNOSTIC_ID,
  type: "Microsoft.ApiManagement/service/diagnostics",
  properties: {
    alwaysLog: "allErrors",
    backend: {
      request: { body: { bytes: 100 }, headers: [] },
      response: { body: { bytes: 100 }, headers: [] },
    },
    frontend: {
      request: { body: { bytes: 100 }, headers: [] },
      response: { body: { bytes: 100 }, headers: [] },
    },
    httpCorrelationProtocol: "Legacy",
    logClientIp: true,
    loggerId: `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.ApiManagement/service/${SERVICE_NAME}/loggers/aisamplingtest`,
    sampling: { percentage: 100, samplingType: "fixed" },
    verbosity: "information",
  },
};

export const DIAGNOSTIC_PAGE: DiagnosticCollection = {
  value: [DIAGNOSTIC],
};

export const NEXT_PAGE: DiagnosticCollection = {
  nextLink: "https://management.azure.com/next-page",
  value: [{ name: "azuremonitor", properties: { loggerId: "/loggers/azuremonitor" } }],
};

export const CREATE_BODY: DiagnosticParameters = {
  properties: {
    loggerId: "/loggers/azuremonitor",
    sampling: { percentage: 50, samplingType: "fixed" },
  },
};
