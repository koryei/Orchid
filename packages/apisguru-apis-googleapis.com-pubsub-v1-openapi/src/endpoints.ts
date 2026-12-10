/**
 * Endpoint manifest for the Cloud Pub/Sub API (v1), generated from
 * `specs/valid/apisguru-apis-googleapis.com-pubsub-v1-openapi.json`.
 *
 * Every `(METHOD, path)` pair of the OpenAPI document is listed exactly once so
 * the SDK and the MCP server share a single source of truth.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  { method: "DELETE", path: "/v1/{name}", operationId: "pubsub.projects.schemas.delete" },
  { method: "GET", path: "/v1/{name}", operationId: "pubsub.projects.schemas.get" },
  { method: "PATCH", path: "/v1/{name}", operationId: "pubsub.projects.topics.patch" },
  { method: "PUT", path: "/v1/{name}", operationId: "pubsub.projects.topics.create" },
  { method: "POST", path: "/v1/{name}:commit", operationId: "pubsub.projects.schemas.commit" },
  { method: "DELETE", path: "/v1/{name}:deleteRevision", operationId: "pubsub.projects.schemas.deleteRevision" },
  { method: "GET", path: "/v1/{name}:listRevisions", operationId: "pubsub.projects.schemas.listRevisions" },
  { method: "POST", path: "/v1/{name}:rollback", operationId: "pubsub.projects.schemas.rollback" },
  { method: "GET", path: "/v1/{parent}/schemas", operationId: "pubsub.projects.schemas.list" },
  { method: "POST", path: "/v1/{parent}/schemas", operationId: "pubsub.projects.schemas.create" },
  { method: "POST", path: "/v1/{parent}/schemas:validate", operationId: "pubsub.projects.schemas.validate" },
  { method: "POST", path: "/v1/{parent}/schemas:validateMessage", operationId: "pubsub.projects.schemas.validateMessage" },
  { method: "GET", path: "/v1/{project}/snapshots", operationId: "pubsub.projects.snapshots.list" },
  { method: "GET", path: "/v1/{project}/subscriptions", operationId: "pubsub.projects.subscriptions.list" },
  { method: "GET", path: "/v1/{project}/topics", operationId: "pubsub.projects.topics.list" },
  { method: "GET", path: "/v1/{resource}:getIamPolicy", operationId: "pubsub.projects.topics.getIamPolicy" },
  { method: "POST", path: "/v1/{resource}:setIamPolicy", operationId: "pubsub.projects.topics.setIamPolicy" },
  { method: "POST", path: "/v1/{resource}:testIamPermissions", operationId: "pubsub.projects.topics.testIamPermissions" },
  { method: "DELETE", path: "/v1/{snapshot}", operationId: "pubsub.projects.snapshots.delete" },
  { method: "GET", path: "/v1/{snapshot}", operationId: "pubsub.projects.snapshots.get" },
  { method: "DELETE", path: "/v1/{subscription}", operationId: "pubsub.projects.subscriptions.delete" },
  { method: "GET", path: "/v1/{subscription}", operationId: "pubsub.projects.subscriptions.get" },
  { method: "POST", path: "/v1/{subscription}:acknowledge", operationId: "pubsub.projects.subscriptions.acknowledge" },
  { method: "POST", path: "/v1/{subscription}:detach", operationId: "pubsub.projects.subscriptions.detach" },
  { method: "POST", path: "/v1/{subscription}:modifyAckDeadline", operationId: "pubsub.projects.subscriptions.modifyAckDeadline" },
  { method: "POST", path: "/v1/{subscription}:modifyPushConfig", operationId: "pubsub.projects.subscriptions.modifyPushConfig" },
  { method: "POST", path: "/v1/{subscription}:pull", operationId: "pubsub.projects.subscriptions.pull" },
  { method: "POST", path: "/v1/{subscription}:seek", operationId: "pubsub.projects.subscriptions.seek" },
  { method: "DELETE", path: "/v1/{topic}", operationId: "pubsub.projects.topics.delete" },
  { method: "GET", path: "/v1/{topic}", operationId: "pubsub.projects.topics.get" },
  { method: "GET", path: "/v1/{topic}/snapshots", operationId: "pubsub.projects.topics.snapshots.list" },
  { method: "GET", path: "/v1/{topic}/subscriptions", operationId: "pubsub.projects.topics.subscriptions.list" },
  { method: "POST", path: "/v1/{topic}:publish", operationId: "pubsub.projects.topics.publish" },
];
