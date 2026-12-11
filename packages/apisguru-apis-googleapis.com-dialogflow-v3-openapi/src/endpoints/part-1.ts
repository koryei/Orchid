import type { EndpointRow } from "./types";

/** Endpoint table rows 1-21 of the Dialogflow v3 OpenAPI document. */
export const PART_1: readonly EndpointRow[] = [
  ["GET", "/v3/{agent}/testCases:calculateCoverage", "dialogflow.projects.locations.agents.testCases.calculateCoverage"],
  ["POST", "/v3/{baseVersion}:compareVersions", "dialogflow.projects.locations.agents.flows.versions.compareVersions"],
  ["POST", "/v3/{environment}:deployFlow", "dialogflow.projects.locations.agents.environments.deployFlow"],
  ["POST", "/v3/{environment}:runContinuousTest", "dialogflow.projects.locations.agents.environments.runContinuousTest"],
  ["DELETE", "/v3/{name}", "dialogflow.projects.locations.securitySettings.delete"],
  ["GET", "/v3/{name}", "dialogflow.projects.operations.get"],
  ["PATCH", "/v3/{name}", "dialogflow.projects.locations.securitySettings.patch"],
  ["GET", "/v3/{name}/locations", "dialogflow.projects.locations.list"],
  ["GET", "/v3/{name}/operations", "dialogflow.projects.operations.list"],
  ["POST", "/v3/{name}:cancel", "dialogflow.projects.operations.cancel"],
  ["POST", "/v3/{name}:export", "dialogflow.projects.locations.agents.flows.export"],
  ["POST", "/v3/{name}:load", "dialogflow.projects.locations.agents.flows.versions.load"],
  ["GET", "/v3/{name}:lookupEnvironmentHistory", "dialogflow.projects.locations.agents.environments.lookupEnvironmentHistory"],
  ["POST", "/v3/{name}:restore", "dialogflow.projects.locations.agents.restore"],
  ["POST", "/v3/{name}:run", "dialogflow.projects.locations.agents.testCases.run"],
  ["POST", "/v3/{name}:start", "dialogflow.projects.locations.agents.environments.experiments.start"],
  ["POST", "/v3/{name}:stop", "dialogflow.projects.locations.agents.environments.experiments.stop"],
  ["POST", "/v3/{name}:train", "dialogflow.projects.locations.agents.flows.train"],
  ["POST", "/v3/{name}:validate", "dialogflow.projects.locations.agents.flows.validate"],
  ["GET", "/v3/{parent}/agents", "dialogflow.projects.locations.agents.list"],
  ["POST", "/v3/{parent}/agents", "dialogflow.projects.locations.agents.create"],
];
