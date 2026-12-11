import type { EndpointRow } from "./types";

/** First half of the BeyondCorp v1alpha operation table. */
export const ENDPOINT_ROWS_PART_1: readonly EndpointRow[] = [
  {
    method: "POST",
    path: "/v1alpha/{appConnector}:reportStatus",
    operationId: "beyondcorp.projects.locations.appConnectors.reportStatus",
    summary: "Reports the runtime status of one app connector.",
  },
  {
    method: "GET",
    path: "/v1alpha/{appConnector}:resolveInstanceConfig",
    operationId: "beyondcorp.projects.locations.appConnectors.resolveInstanceConfig",
    summary: "Resolves the instance configuration for one app connector.",
  },
  {
    method: "POST",
    path: "/v1alpha/{connector}:reportStatus",
    operationId: "beyondcorp.projects.locations.connectors.reportStatus",
    summary: "Reports the runtime status of one connector.",
  },
  {
    method: "GET",
    path: "/v1alpha/{connector}:resolveInstanceConfig",
    operationId: "beyondcorp.projects.locations.connectors.resolveInstanceConfig",
    summary: "Resolves the instance configuration for one connector.",
  },
  {
    method: "GET",
    path: "/v1alpha/{insight}:configuredInsight",
    operationId: "beyondcorp.projects.locations.insights.configuredInsight",
    summary: "Fetches the value of a configured insight for the given filters.",
  },
  {
    method: "DELETE",
    path: "/v1alpha/{name}",
    operationId: "beyondcorp.projects.locations.operations.delete",
    summary: "Deletes a long-running operation by name.",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}",
    operationId: "beyondcorp.projects.locations.operations.get",
    summary: "Gets the latest state of a long-running operation.",
  },
  {
    method: "PATCH",
    path: "/v1alpha/{name}",
    operationId: "beyondcorp.projects.locations.connectors.patch",
    summary: "Updates the mutable parameters of a single connector.",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}/locations",
    operationId: "beyondcorp.projects.locations.list",
    summary: "Lists the locations supported by the service.",
  },
  {
    method: "GET",
    path: "/v1alpha/{name}/operations",
    operationId: "beyondcorp.projects.locations.operations.list",
    summary: "Lists operations matching the given filter.",
  },
  {
    method: "POST",
    path: "/v1alpha/{name}:cancel",
    operationId: "beyondcorp.projects.locations.operations.cancel",
    summary: "Requests asynchronous cancellation of a long-running operation.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/appConnections",
    operationId: "beyondcorp.projects.locations.appConnections.list",
    summary: "Lists app connections in a project and location.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/appConnections",
    operationId: "beyondcorp.projects.locations.appConnections.create",
    summary: "Creates a new app connection.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/appConnections:resolve",
    operationId: "beyondcorp.projects.locations.appConnections.resolve",
    summary: "Resolves app connection details for a given app connector.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/appConnectors",
    operationId: "beyondcorp.projects.locations.appConnectors.list",
    summary: "Lists app connectors in a project and location.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/appConnectors",
    operationId: "beyondcorp.projects.locations.appConnectors.create",
    summary: "Creates a new app connector.",
  },
  {
    method: "GET",
    path: "/v1alpha/{parent}/appGateways",
    operationId: "beyondcorp.projects.locations.appGateways.list",
    summary: "Lists app gateways in a project and location.",
  },
  {
    method: "POST",
    path: "/v1alpha/{parent}/appGateways",
    operationId: "beyondcorp.projects.locations.appGateways.create",
    summary: "Creates a new app gateway.",
  },
];
