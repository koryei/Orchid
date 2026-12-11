import type { EndpointSpec } from "./types";

/** Achievement definitions, achievements, applications and events operations. */
export const ENDPOINTS_PART_1: readonly EndpointSpec[] = [
  {
    method: "GET",
    path: "/games/v1/achievements",
    operationId: "games.achievementDefinitions.list",
  },
  {
    method: "POST",
    path: "/games/v1/achievements/updateMultiple",
    operationId: "games.achievements.updateMultiple",
  },
  {
    method: "POST",
    path: "/games/v1/achievements/{achievementId}/increment",
    operationId: "games.achievements.increment",
  },
  {
    method: "POST",
    path: "/games/v1/achievements/{achievementId}/reveal",
    operationId: "games.achievements.reveal",
  },
  {
    method: "POST",
    path: "/games/v1/achievements/{achievementId}/setStepsAtLeast",
    operationId: "games.achievements.setStepsAtLeast",
  },
  {
    method: "POST",
    path: "/games/v1/achievements/{achievementId}/unlock",
    operationId: "games.achievements.unlock",
  },
  {
    method: "POST",
    path: "/games/v1/applications/getEndPoint",
    operationId: "games.applications.getEndPoint",
  },
  {
    method: "POST",
    path: "/games/v1/applications/played",
    operationId: "games.applications.played",
  },
  {
    method: "GET",
    path: "/games/v1/applications/{applicationId}",
    operationId: "games.applications.get",
  },
  {
    method: "GET",
    path: "/games/v1/applications/{applicationId}/verify",
    operationId: "games.applications.verify",
  },
  {
    method: "GET",
    path: "/games/v1/eventDefinitions",
    operationId: "games.events.listDefinitions",
  },
  {
    method: "GET",
    path: "/games/v1/events",
    operationId: "games.events.listByPlayer",
  },
  {
    method: "POST",
    path: "/games/v1/events",
    operationId: "games.events.record",
  },
];
