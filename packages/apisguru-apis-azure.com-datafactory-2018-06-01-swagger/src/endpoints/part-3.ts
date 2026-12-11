import { FACTORY, type EndpointRow, r } from "./base";

/** Debug-session queries, pipeline/trigger run queries and triggers. */
export const PART_3: readonly EndpointRow[] = [
  r("POST", `${FACTORY}/{factoryName}/queryDataFlowDebugSessions`, "DataFlowDebugSession_QueryByFactory"),
  r("POST", `${FACTORY}/{factoryName}/queryPipelineRuns`, "PipelineRuns_QueryByFactory"),
  r("POST", `${FACTORY}/{factoryName}/queryTriggerRuns`, "TriggerRuns_QueryByFactory"),
  r("GET", `${FACTORY}/{factoryName}/triggers`, "Triggers_ListByFactory"),
  r("DELETE", `${FACTORY}/{factoryName}/triggers/{triggerName}`, "Triggers_Delete"),
  r("GET", `${FACTORY}/{factoryName}/triggers/{triggerName}`, "Triggers_Get"),
  r("PUT", `${FACTORY}/{factoryName}/triggers/{triggerName}`, "Triggers_CreateOrUpdate"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/getEventSubscriptionStatus`, "Triggers_GetEventSubscriptionStatus"),
  r("GET", `${FACTORY}/{factoryName}/triggers/{triggerName}/rerunTriggers`, "RerunTriggers_ListByTrigger"),
  r("PUT", `${FACTORY}/{factoryName}/triggers/{triggerName}/rerunTriggers/{rerunTriggerName}`, "RerunTriggers_Create"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/rerunTriggers/{rerunTriggerName}/cancel`, "RerunTriggers_Cancel"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/rerunTriggers/{rerunTriggerName}/start`, "RerunTriggers_Start"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/rerunTriggers/{rerunTriggerName}/stop`, "RerunTriggers_Stop"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/start`, "Triggers_Start"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/stop`, "Triggers_Stop"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/subscribeToEvents`, "Triggers_SubscribeToEvents"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/triggerRuns/{runId}/rerun`, "TriggerRuns_Rerun"),
  r("POST", `${FACTORY}/{factoryName}/triggers/{triggerName}/unsubscribeFromEvents`, "Triggers_UnsubscribeFromEvents"),
];
