import type { EndpointTuple } from "./types";

/** OpenAPI operations 41-80 of the Dialogflow v2beta1 document. */
export const ENDPOINTS_PART_2: readonly EndpointTuple[] = [
  ["POST", "/v2beta1/{parent}/environments", "dialogflow.projects.locations.agent.environments.create"],
  ["GET", "/v2beta1/{parent}/history", "dialogflow.projects.locations.agent.environments.getHistory"],
  ["GET", "/v2beta1/{parent}/intents", "dialogflow.projects.locations.agent.intents.list"],
  ["POST", "/v2beta1/{parent}/intents", "dialogflow.projects.locations.agent.intents.create"],
  ["POST", "/v2beta1/{parent}/intents:batchDelete", "dialogflow.projects.locations.agent.intents.batchDelete"],
  ["POST", "/v2beta1/{parent}/intents:batchUpdate", "dialogflow.projects.locations.agent.intents.batchUpdate"],
  ["GET", "/v2beta1/{parent}/knowledgeBases", "dialogflow.projects.locations.knowledgeBases.list"],
  ["POST", "/v2beta1/{parent}/knowledgeBases", "dialogflow.projects.locations.knowledgeBases.create"],
  ["GET", "/v2beta1/{parent}/messages", "dialogflow.projects.locations.conversations.messages.list"],
  ["POST", "/v2beta1/{parent}/messages:batchCreate", "dialogflow.projects.locations.conversations.messages.batchCreate"],
  ["GET", "/v2beta1/{parent}/participants", "dialogflow.projects.locations.conversations.participants.list"],
  ["POST", "/v2beta1/{parent}/participants", "dialogflow.projects.locations.conversations.participants.create"],
  ["GET", "/v2beta1/{parent}/suggestions", "dialogflow.projects.conversations.participants.suggestions.list"],
  ["POST", "/v2beta1/{parent}/suggestions:compile", "dialogflow.projects.conversations.participants.suggestions.compile"],
  ["POST", "/v2beta1/{parent}/suggestions:generateStatelessSummary", "dialogflow.projects.suggestions.generateStatelessSummary"],
  ["POST", "/v2beta1/{parent}/suggestions:searchKnowledge", "dialogflow.projects.suggestions.searchKnowledge"],
  ["POST", "/v2beta1/{parent}/suggestions:suggestArticles", "dialogflow.projects.locations.conversations.participants.suggestions.suggestArticles"],
  ["POST", "/v2beta1/{parent}/suggestions:suggestFaqAnswers", "dialogflow.projects.locations.conversations.participants.suggestions.suggestFaqAnswers"],
  ["POST", "/v2beta1/{parent}/suggestions:suggestSmartReplies", "dialogflow.projects.locations.conversations.participants.suggestions.suggestSmartReplies"],
  ["GET", "/v2beta1/{parent}/versions", "dialogflow.projects.locations.agent.versions.list"],
  ["POST", "/v2beta1/{parent}/versions", "dialogflow.projects.locations.agent.versions.create"],
  ["POST", "/v2beta1/{participant}:analyzeContent", "dialogflow.projects.locations.conversations.participants.analyzeContent"],
  ["POST", "/v2beta1/{session}:detectIntent", "dialogflow.projects.locations.agent.sessions.detectIntent"],
];
