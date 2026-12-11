import type { EndpointRow } from "./types";

/** Endpoint table rows 22-42 of the Dialogflow v3 OpenAPI document. */
export const PART_2: readonly EndpointRow[] = [
  ["GET", "/v3/{parent}/changelogs", "dialogflow.projects.locations.agents.changelogs.list"],
  ["GET", "/v3/{parent}/continuousTestResults", "dialogflow.projects.locations.agents.environments.continuousTestResults.list"],
  ["GET", "/v3/{parent}/deployments", "dialogflow.projects.locations.agents.environments.deployments.list"],
  ["GET", "/v3/{parent}/entityTypes", "dialogflow.projects.locations.agents.sessions.entityTypes.list"],
  ["POST", "/v3/{parent}/entityTypes", "dialogflow.projects.locations.agents.sessions.entityTypes.create"],
  ["POST", "/v3/{parent}/entityTypes:export", "dialogflow.projects.locations.agents.entityTypes.export"],
  ["POST", "/v3/{parent}/entityTypes:import", "dialogflow.projects.locations.agents.entityTypes.import"],
  ["GET", "/v3/{parent}/environments", "dialogflow.projects.locations.agents.environments.list"],
  ["POST", "/v3/{parent}/environments", "dialogflow.projects.locations.agents.environments.create"],
  ["GET", "/v3/{parent}/experiments", "dialogflow.projects.locations.agents.environments.experiments.list"],
  ["POST", "/v3/{parent}/experiments", "dialogflow.projects.locations.agents.environments.experiments.create"],
  ["GET", "/v3/{parent}/flows", "dialogflow.projects.locations.agents.flows.list"],
  ["POST", "/v3/{parent}/flows", "dialogflow.projects.locations.agents.flows.create"],
  ["POST", "/v3/{parent}/flows:import", "dialogflow.projects.locations.agents.flows.import"],
  ["GET", "/v3/{parent}/generators", "dialogflow.projects.locations.agents.generators.list"],
  ["POST", "/v3/{parent}/generators", "dialogflow.projects.locations.agents.generators.create"],
  ["GET", "/v3/{parent}/intents", "dialogflow.projects.locations.agents.intents.list"],
  ["POST", "/v3/{parent}/intents", "dialogflow.projects.locations.agents.intents.create"],
  ["POST", "/v3/{parent}/intents:export", "dialogflow.projects.locations.agents.intents.export"],
  ["POST", "/v3/{parent}/intents:import", "dialogflow.projects.locations.agents.intents.import"],
  ["GET", "/v3/{parent}/pages", "dialogflow.projects.locations.agents.flows.pages.list"],
];
