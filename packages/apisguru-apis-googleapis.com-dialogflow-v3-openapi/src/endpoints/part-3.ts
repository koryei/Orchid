import type { EndpointRow } from "./types";

/** Endpoint table rows 43-63 of the Dialogflow v3 OpenAPI document. */
export const PART_3: readonly EndpointRow[] = [
  ["POST", "/v3/{parent}/pages", "dialogflow.projects.locations.agents.flows.pages.create"],
  ["GET", "/v3/{parent}/results", "dialogflow.projects.locations.agents.testCases.results.list"],
  ["GET", "/v3/{parent}/securitySettings", "dialogflow.projects.locations.securitySettings.list"],
  ["POST", "/v3/{parent}/securitySettings", "dialogflow.projects.locations.securitySettings.create"],
  ["GET", "/v3/{parent}/testCases", "dialogflow.projects.locations.agents.testCases.list"],
  ["POST", "/v3/{parent}/testCases", "dialogflow.projects.locations.agents.testCases.create"],
  ["POST", "/v3/{parent}/testCases:batchDelete", "dialogflow.projects.locations.agents.testCases.batchDelete"],
  ["POST", "/v3/{parent}/testCases:batchRun", "dialogflow.projects.locations.agents.testCases.batchRun"],
  ["POST", "/v3/{parent}/testCases:export", "dialogflow.projects.locations.agents.testCases.export"],
  ["POST", "/v3/{parent}/testCases:import", "dialogflow.projects.locations.agents.testCases.import"],
  ["GET", "/v3/{parent}/transitionRouteGroups", "dialogflow.projects.locations.agents.transitionRouteGroups.list"],
  ["POST", "/v3/{parent}/transitionRouteGroups", "dialogflow.projects.locations.agents.transitionRouteGroups.create"],
  ["GET", "/v3/{parent}/versions", "dialogflow.projects.locations.agents.flows.versions.list"],
  ["POST", "/v3/{parent}/versions", "dialogflow.projects.locations.agents.flows.versions.create"],
  ["GET", "/v3/{parent}/webhooks", "dialogflow.projects.locations.agents.webhooks.list"],
  ["POST", "/v3/{parent}/webhooks", "dialogflow.projects.locations.agents.webhooks.create"],
  ["POST", "/v3/{session}:detectIntent", "dialogflow.projects.locations.agents.sessions.detectIntent"],
  ["POST", "/v3/{session}:fulfillIntent", "dialogflow.projects.locations.agents.sessions.fulfillIntent"],
  ["POST", "/v3/{session}:matchIntent", "dialogflow.projects.locations.agents.sessions.matchIntent"],
  ["POST", "/v3/{session}:serverStreamingDetectIntent", "dialogflow.projects.locations.agents.sessions.serverStreamingDetectIntent"],
  ["POST", "/v3/{session}:submitAnswerFeedback", "dialogflow.projects.locations.agents.sessions.submitAnswerFeedback"],
];
