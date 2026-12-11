/**
 * Semantic MCP (Model Context Protocol) server surface for the Airbyte
 * Configuration API (1.0.0).
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link AirbyteClient}.
 *
 * Tool arguments are untrusted: each handler runs the payload guard from
 * `./security` (prototype-pollution keys, cycles, oversized or deeply nested
 * input) before the strict Zod schema is applied.
 */
import { z } from "zod";
import { AirbyteClient } from "./client";
import { assertSafePayload } from "./security";

/** A single MCP tool exposing one configuration API operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: AirbyteClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  call: (client: AirbyteClient, input: z.infer<S>) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler guards and then
 * validates untrusted input against the strict schema.
 */
function op<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (args: unknown, client: AirbyteClient): Promise<unknown> => {
      assertSafePayload(args);
      return spec.call(client, spec.inputSchema.parse(args));
    },
  };
}

// ---- shared input schemas --------------------------------------------------

const noArgs = z.object({}).strict();

const jsonBody = z
  .record(z.string(), z.unknown())
  .describe("JSON request body, as documented by the OpenAPI requestBody schema");

const optionalBody = z
  .object({ body: jsonBody.optional() })
  .strict();

function body<T extends z.ZodTypeAny>(schema: T): z.ZodObject<{ body: T }> {
  return z.object({ body: schema }).strict();
}

const workspaceIdBody = z.object({ workspaceId: z.string().uuid() }).strict();
const connectionIdBody = z.object({ connectionId: z.string().uuid() }).strict();
const sourceIdBody = z.object({ sourceId: z.string().uuid() }).strict();
const destinationIdBody = z.object({ destinationId: z.string().uuid() }).strict();
const operationIdBody = z.object({ operationId: z.string().uuid() }).strict();
const jobIdBody = z.object({ id: z.number().int().nonnegative() }).strict();
const slugBody = z
  .object({ slug: z.string().min(1).max(256).regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/) })
  .strict();
const logsBody = z.object({ logType: z.enum(["server", "scheduler"]) }).strict();
const feedbackBody = z.object({ workspaceId: z.string().uuid() }).strict();
const attemptBody = z
  .object({ jobId: z.number().int().nonnegative(), attemptNumber: z.number().int().nonnegative() })
  .passthrough();

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  op({
    name: "save_stats",
    description: "For worker to set sync stats of a running attempt.",
    method: "POST",
    path: "/v1/attempt/save_stats",
    inputSchema: body(attemptBody),
    call: (c, i) => c.saveStats(i.body),
  }),
  op({
    name: "save_sync_config",
    description: "For worker to save the AttemptSyncConfig for an attempt.",
    method: "POST",
    path: "/v1/attempt/save_sync_config",
    inputSchema: body(attemptBody),
    call: (c, i) => c.saveSyncConfig(i.body),
  }),
  op({
    name: "set_workflow_in_attempt",
    description: "For worker to register the workflow id in attempt.",
    method: "POST",
    path: "/v1/attempt/set_workflow_in_attempt",
    inputSchema: body(attemptBody),
    call: (c, i) => c.setWorkflowInAttempt(i.body),
  }),
  op({
    name: "create_connection",
    description: "Create a connection between a source and a destination.",
    method: "POST",
    path: "/v1/connections/create",
    inputSchema: body(jsonBody),
    call: (c, i) => c.createConnection(i.body),
  }),
  op({
    name: "delete_connection",
    description: "Delete a connection.",
    method: "POST",
    path: "/v1/connections/delete",
    inputSchema: connectionIdBody,
    call: (c, i) => c.deleteConnection(i),
  }),
  op({
    name: "get_connection",
    description: "Get a connection.",
    method: "POST",
    path: "/v1/connections/get",
    inputSchema: connectionIdBody,
    call: (c, i) => c.getConnection(i),
  }),
  op({
    name: "list_connections_for_workspace",
    description: "Returns all (non-deleted) connections for a workspace.",
    method: "POST",
    path: "/v1/connections/list",
    inputSchema: workspaceIdBody,
    call: (c, i) => c.listConnectionsForWorkspace(i),
  }),
  op({
    name: "list_all_connections_for_workspace",
    description: "Returns all connections for a workspace, including deleted ones.",
    method: "POST",
    path: "/v1/connections/list_all",
    inputSchema: workspaceIdBody,
    call: (c, i) => c.listAllConnectionsForWorkspace(i),
  }),
  op({
    name: "reset_connection",
    description: "Reset the data for a connection and reset cursors to their initial state.",
    method: "POST",
    path: "/v1/connections/reset",
    inputSchema: connectionIdBody,
    call: (c, i) => c.resetConnection(i),
  }),
  op({
    name: "search_connections",
    description: "Search connections by name, status or nested source/destination fields.",
    method: "POST",
    path: "/v1/connections/search",
    inputSchema: body(jsonBody),
    call: (c, i) => c.searchConnections(i.body),
  }),
  op({
    name: "sync_connection",
    description: "Trigger a manual sync of the connection.",
    method: "POST",
    path: "/v1/connections/sync",
    inputSchema: connectionIdBody,
    call: (c, i) => c.syncConnection(i),
  }),
  op({
    name: "update_connection",
    description: "Apply a patch-style update to a connection.",
    method: "POST",
    path: "/v1/connections/update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.updateConnection(i.body),
  }),
  op({
    name: "get_destination_definition_specification",
    description: "Get the specification for a destination definition.",
    method: "POST",
    path: "/v1/destination_definition_specifications/get",
    inputSchema: body(jsonBody),
    call: (c, i) => c.getDestinationDefinitionSpecification(i.body),
  }),
  op({
    name: "create_custom_destination_definition",
    description: "Create a custom destination definition for the given workspace.",
    method: "POST",
    path: "/v1/destination_definitions/create_custom",
    inputSchema: optionalBody,
    call: (c, i) => c.createCustomDestinationDefinition(i.body),
  }),
  op({
    name: "delete_destination_definition",
    description: "Delete a destination definition.",
    method: "POST",
    path: "/v1/destination_definitions/delete",
    inputSchema: body(jsonBody),
    call: (c, i) => c.deleteDestinationDefinition(i.body),
  }),
  op({
    name: "get_destination_definition",
    description: "Get a destination definition.",
    method: "POST",
    path: "/v1/destination_definitions/get",
    inputSchema: body(jsonBody),
    call: (c, i) => c.getDestinationDefinition(i.body),
  }),
  op({
    name: "get_destination_definition_for_workspace",
    description: "Get a destination definition configured for the given workspace.",
    method: "POST",
    path: "/v1/destination_definitions/get_for_workspace",
    inputSchema: body(jsonBody),
    call: (c, i) => c.getDestinationDefinitionForWorkspace(i.body),
  }),
  op({
    name: "grant_destination_definition_to_workspace",
    description: "Grant a private, non-custom destination definition to a workspace.",
    method: "POST",
    path: "/v1/destination_definitions/grant_definition",
    inputSchema: body(jsonBody),
    call: (c, i) => c.grantDestinationDefinitionToWorkspace(i.body),
  }),
  op({
    name: "list_destination_definitions",
    description: "List every destination definition the deployment is configured to use.",
    method: "POST",
    path: "/v1/destination_definitions/list",
    inputSchema: noArgs,
    call: (c) => c.listDestinationDefinitions(),
  }),
  op({
    name: "list_destination_definitions_for_workspace",
    description: "List the destination definitions a workspace is configured to use.",
    method: "POST",
    path: "/v1/destination_definitions/list_for_workspace",
    inputSchema: optionalBody,
    call: (c, i) => c.listDestinationDefinitionsForWorkspace(i.body),
  }),
  op({
    name: "list_latest_destination_definitions",
    description: "List the latest destination definitions Airbyte supports.",
    method: "POST",
    path: "/v1/destination_definitions/list_latest",
    inputSchema: noArgs,
    call: (c) => c.listLatestDestinationDefinitions(),
  }),
  op({
    name: "list_private_destination_definitions",
    description: "List private destination definitions and whether the workspace has a grant for each.",
    method: "POST",
    path: "/v1/destination_definitions/list_private",
    inputSchema: optionalBody,
    call: (c, i) => c.listPrivateDestinationDefinitions(i.body),
  }),
  op({
    name: "revoke_destination_definition_from_workspace",
    description: "Revoke a grant to a private destination definition from a workspace.",
    method: "POST",
    path: "/v1/destination_definitions/revoke_definition",
    inputSchema: body(jsonBody),
    call: (c, i) => c.revokeDestinationDefinitionFromWorkspace(i.body),
  }),
  op({
    name: "update_destination_definition",
    description: "Update a destination definition.",
    method: "POST",
    path: "/v1/destination_definitions/update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.updateDestinationDefinition(i.body),
  }),
  op({
    name: "complete_destination_oauth",
    description: "Given a destination definition ID, exchange the OAuth code for tokens.",
    method: "POST",
    path: "/v1/destination_oauths/complete_oauth",
    inputSchema: body(jsonBody),
    call: (c, i) => c.completeDestinationOAuth(i.body),
  }),
  op({
    name: "get_destination_oauth_consent",
    description: "Return the OAuth consent screen URL for a destination definition.",
    method: "POST",
    path: "/v1/destination_oauths/get_consent_url",
    inputSchema: body(jsonBody),
    call: (c, i) => c.getDestinationOAuthConsent(i.body),
  }),
  op({
    name: "set_instancewide_destination_oauth_params",
    description: "Set instancewide OAuth parameters injected into destination OAuth flows.",
    method: "POST",
    path: "/v1/destination_oauths/oauth_params/create",
    inputSchema: body(jsonBody),
    call: (c, i) => c.setInstancewideDestinationOauthParams(i.body),
  }),
  op({
    name: "check_connection_to_destination",
    description: "Check connectivity to a configured destination.",
    method: "POST",
    path: "/v1/destinations/check_connection",
    inputSchema: destinationIdBody,
    call: (c, i) => c.checkConnectionToDestination(i),
  }),
  op({
    name: "check_connection_to_destination_for_update",
    description: "Check connectivity for a proposed destination update.",
    method: "POST",
    path: "/v1/destinations/check_connection_for_update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.checkConnectionToDestinationForUpdate(i.body),
  }),
  op({
    name: "clone_destination",
    description: "Clone a destination.",
    method: "POST",
    path: "/v1/destinations/clone",
    inputSchema: body(jsonBody),
    call: (c, i) => c.cloneDestination(i.body),
  }),
  op({
    name: "create_destination",
    description: "Create a destination.",
    method: "POST",
    path: "/v1/destinations/create",
    inputSchema: body(jsonBody),
    call: (c, i) => c.createDestination(i.body),
  }),
  op({
    name: "delete_destination",
    description: "Delete a destination.",
    method: "POST",
    path: "/v1/destinations/delete",
    inputSchema: destinationIdBody,
    call: (c, i) => c.deleteDestination(i),
  }),
  op({
    name: "get_destination",
    description: "Get a configured destination.",
    method: "POST",
    path: "/v1/destinations/get",
    inputSchema: destinationIdBody,
    call: (c, i) => c.getDestination(i),
  }),
  op({
    name: "list_destinations_for_workspace",
    description: "List configured destinations for a workspace.",
    method: "POST",
    path: "/v1/destinations/list",
    inputSchema: workspaceIdBody,
    call: (c, i) => c.listDestinationsForWorkspace(i),
  }),
  op({
    name: "search_destinations",
    description: "Search destinations.",
    method: "POST",
    path: "/v1/destinations/search",
    inputSchema: body(jsonBody),
    call: (c, i) => c.searchDestinations(i.body),
  }),
  op({
    name: "update_destination",
    description: "Update a destination.",
    method: "POST",
    path: "/v1/destinations/update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.updateDestination(i.body),
  }),
  op({
    name: "get_health_check",
    description: "Health check endpoint reporting whether the API is available.",
    method: "GET",
    path: "/v1/health",
    inputSchema: noArgs,
    call: (c) => c.getHealthCheck(),
  }),
  op({
    name: "cancel_job",
    description: "Cancel a running job.",
    method: "POST",
    path: "/v1/jobs/cancel",
    inputSchema: jobIdBody,
    call: (c, i) => c.cancelJob(i),
  }),
  op({
    name: "get_job_info",
    description: "Get information about a job.",
    method: "POST",
    path: "/v1/jobs/get",
    inputSchema: jobIdBody,
    call: (c, i) => c.getJobInfo(i),
  }),
  op({
    name: "get_job_debug_info",
    description: "Get everything needed to debug a job.",
    method: "POST",
    path: "/v1/jobs/get_debug_info",
    inputSchema: jobIdBody,
    call: (c, i) => c.getJobDebugInfo(i),
  }),
  op({
    name: "get_last_replication_job",
    description: "Get the last replication job of a connection, if any.",
    method: "POST",
    path: "/v1/jobs/get_last_replication_job",
    inputSchema: connectionIdBody,
    call: (c, i) => c.getLastReplicationJob(i),
  }),
  op({
    name: "get_job_info_light",
    description: "Get job information excluding attempt info and logs.",
    method: "POST",
    path: "/v1/jobs/get_light",
    inputSchema: jobIdBody,
    call: (c, i) => c.getJobInfoLight(i),
  }),
  op({
    name: "get_attempt_normalization_statuses_for_job",
    description: "Get normalization status to decide whether the normalization phase can be bypassed.",
    method: "POST",
    path: "/v1/jobs/get_normalization_status",
    inputSchema: optionalBody,
    call: (c, i) => c.getAttemptNormalizationStatusesForJob(i.body),
  }),
  op({
    name: "list_jobs_for",
    description: "Returns recent jobs for a connection in descending createdAt order.",
    method: "POST",
    path: "/v1/jobs/list",
    inputSchema: body(jsonBody),
    call: (c, i) => c.listJobsFor(i.body),
  }),
  op({
    name: "get_logs",
    description: "Download the logs of a job as plain text.",
    method: "POST",
    path: "/v1/logs/get",
    inputSchema: logsBody,
    call: (c, i) => c.getLogs(i),
  }),
  op({
    name: "try_notification_config",
    description: "Send a test notification using the supplied configuration.",
    method: "POST",
    path: "/v1/notifications/try",
    inputSchema: body(jsonBody),
    call: (c, i) => c.tryNotificationConfig(i.body),
  }),
  op({
    name: "get_openapi_spec",
    description: "Returns the OpenAPI specification served by the deployment.",
    method: "GET",
    path: "/v1/openapi",
    inputSchema: noArgs,
    call: (c) => c.getOpenApiSpec(),
  }),
  op({
    name: "check_operation",
    description: "Check whether an operation to be created is valid.",
    method: "POST",
    path: "/v1/operations/check",
    inputSchema: body(jsonBody),
    call: (c, i) => c.checkOperation(i.body),
  }),
  op({
    name: "create_operation",
    description: "Create an operation to be applied as part of a connection pipeline.",
    method: "POST",
    path: "/v1/operations/create",
    inputSchema: body(jsonBody),
    call: (c, i) => c.createOperation(i.body),
  }),
  op({
    name: "delete_operation",
    description: "Delete an operation.",
    method: "POST",
    path: "/v1/operations/delete",
    inputSchema: operationIdBody,
    call: (c, i) => c.deleteOperation(i),
  }),
  op({
    name: "get_operation",
    description: "Return an operation.",
    method: "POST",
    path: "/v1/operations/get",
    inputSchema: operationIdBody,
    call: (c, i) => c.getOperation(i),
  }),
  op({
    name: "list_operations_for_connection",
    description: "Return all operations of a connection.",
    method: "POST",
    path: "/v1/operations/list",
    inputSchema: connectionIdBody,
    call: (c, i) => c.listOperationsForConnection(i),
  }),
  op({
    name: "update_operation",
    description: "Update an operation.",
    method: "POST",
    path: "/v1/operations/update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.updateOperation(i.body),
  }),
  op({
    name: "execute_destination_check_connection",
    description: "Run a check connection for a destination core configuration.",
    method: "POST",
    path: "/v1/scheduler/destinations/check_connection",
    inputSchema: body(jsonBody),
    call: (c, i) => c.executeDestinationCheckConnection(i.body),
  }),
  op({
    name: "execute_source_check_connection",
    description: "Run a check connection for a source core configuration.",
    method: "POST",
    path: "/v1/scheduler/sources/check_connection",
    inputSchema: body(jsonBody),
    call: (c, i) => c.executeSourceCheckConnection(i.body),
  }),
  op({
    name: "execute_source_discover_schema",
    description: "Run discover schema for a source core configuration.",
    method: "POST",
    path: "/v1/scheduler/sources/discover_schema",
    inputSchema: body(jsonBody),
    call: (c, i) => c.executeSourceDiscoverSchema(i.body),
  }),
  op({
    name: "get_source_definition_specification",
    description: "Get the specification for a source definition.",
    method: "POST",
    path: "/v1/source_definition_specifications/get",
    inputSchema: body(jsonBody),
    call: (c, i) => c.getSourceDefinitionSpecification(i.body),
  }),
  op({
    name: "create_custom_source_definition",
    description: "Create a custom source definition for the given workspace.",
    method: "POST",
    path: "/v1/source_definitions/create_custom",
    inputSchema: optionalBody,
    call: (c, i) => c.createCustomSourceDefinition(i.body),
  }),
  op({
    name: "delete_source_definition",
    description: "Delete a source definition.",
    method: "POST",
    path: "/v1/source_definitions/delete",
    inputSchema: body(jsonBody),
    call: (c, i) => c.deleteSourceDefinition(i.body),
  }),
  op({
    name: "get_source_definition",
    description: "Get a source definition.",
    method: "POST",
    path: "/v1/source_definitions/get",
    inputSchema: body(jsonBody),
    call: (c, i) => c.getSourceDefinition(i.body),
  }),
  op({
    name: "get_source_definition_for_workspace",
    description: "Get a source definition configured for the given workspace.",
    method: "POST",
    path: "/v1/source_definitions/get_for_workspace",
    inputSchema: body(jsonBody),
    call: (c, i) => c.getSourceDefinitionForWorkspace(i.body),
  }),
  op({
    name: "grant_source_definition_to_workspace",
    description: "Grant a private, non-custom source definition to a workspace.",
    method: "POST",
    path: "/v1/source_definitions/grant_definition",
    inputSchema: body(jsonBody),
    call: (c, i) => c.grantSourceDefinitionToWorkspace(i.body),
  }),
  op({
    name: "list_source_definitions",
    description: "List every source definition the deployment is configured to use.",
    method: "POST",
    path: "/v1/source_definitions/list",
    inputSchema: noArgs,
    call: (c) => c.listSourceDefinitions(),
  }),
  op({
    name: "list_source_definitions_for_workspace",
    description: "List the source definitions a workspace is configured to use.",
    method: "POST",
    path: "/v1/source_definitions/list_for_workspace",
    inputSchema: optionalBody,
    call: (c, i) => c.listSourceDefinitionsForWorkspace(i.body),
  }),
  op({
    name: "list_latest_source_definitions",
    description: "List the latest source definitions Airbyte supports.",
    method: "POST",
    path: "/v1/source_definitions/list_latest",
    inputSchema: noArgs,
    call: (c) => c.listLatestSourceDefinitions(),
  }),
  op({
    name: "list_private_source_definitions",
    description: "List private source definitions and whether the workspace has a grant for each.",
    method: "POST",
    path: "/v1/source_definitions/list_private",
    inputSchema: optionalBody,
    call: (c, i) => c.listPrivateSourceDefinitions(i.body),
  }),
  op({
    name: "revoke_source_definition_from_workspace",
    description: "Revoke a grant to a private source definition from a workspace.",
    method: "POST",
    path: "/v1/source_definitions/revoke_definition",
    inputSchema: body(jsonBody),
    call: (c, i) => c.revokeSourceDefinitionFromWorkspace(i.body),
  }),
  op({
    name: "update_source_definition",
    description: "Update a source definition's default docker image tag.",
    method: "POST",
    path: "/v1/source_definitions/update",
    inputSchema: optionalBody,
    call: (c, i) => c.updateSourceDefinition(i.body),
  }),
  op({
    name: "complete_source_oauth",
    description: "Given a source definition ID, exchange the OAuth code for tokens.",
    method: "POST",
    path: "/v1/source_oauths/complete_oauth",
    inputSchema: body(jsonBody),
    call: (c, i) => c.completeSourceOAuth(i.body),
  }),
  op({
    name: "get_source_oauth_consent",
    description: "Return the OAuth consent screen URL for a source definition.",
    method: "POST",
    path: "/v1/source_oauths/get_consent_url",
    inputSchema: body(jsonBody),
    call: (c, i) => c.getSourceOAuthConsent(i.body),
  }),
  op({
    name: "set_instancewide_source_oauth_params",
    description: "Set instancewide OAuth parameters injected into source OAuth flows.",
    method: "POST",
    path: "/v1/source_oauths/oauth_params/create",
    inputSchema: body(jsonBody),
    call: (c, i) => c.setInstancewideSourceOauthParams(i.body),
  }),
  op({
    name: "check_connection_to_source",
    description: "Check connectivity to a configured source.",
    method: "POST",
    path: "/v1/sources/check_connection",
    inputSchema: sourceIdBody,
    call: (c, i) => c.checkConnectionToSource(i),
  }),
  op({
    name: "check_connection_to_source_for_update",
    description: "Check connectivity for a proposed source update.",
    method: "POST",
    path: "/v1/sources/check_connection_for_update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.checkConnectionToSourceForUpdate(i.body),
  }),
  op({
    name: "clone_source",
    description: "Clone a source.",
    method: "POST",
    path: "/v1/sources/clone",
    inputSchema: body(jsonBody),
    call: (c, i) => c.cloneSource(i.body),
  }),
  op({
    name: "create_source",
    description: "Create a source.",
    method: "POST",
    path: "/v1/sources/create",
    inputSchema: body(jsonBody),
    call: (c, i) => c.createSource(i.body),
  }),
  op({
    name: "delete_source",
    description: "Delete a source.",
    method: "POST",
    path: "/v1/sources/delete",
    inputSchema: sourceIdBody,
    call: (c, i) => c.deleteSource(i),
  }),
  op({
    name: "discover_schema_for_source",
    description: "Discover the schema catalog of the source.",
    method: "POST",
    path: "/v1/sources/discover_schema",
    inputSchema: body(jsonBody),
    call: (c, i) => c.discoverSchemaForSource(i.body),
  }),
  op({
    name: "get_source",
    description: "Get a source.",
    method: "POST",
    path: "/v1/sources/get",
    inputSchema: sourceIdBody,
    call: (c, i) => c.getSource(i),
  }),
  op({
    name: "list_sources_for_workspace",
    description: "List the (non-deleted) sources of a workspace.",
    method: "POST",
    path: "/v1/sources/list",
    inputSchema: workspaceIdBody,
    call: (c, i) => c.listSourcesForWorkspace(i),
  }),
  op({
    name: "get_most_recent_source_actor_catalog",
    description: "Get the most recent actor catalog for a source.",
    method: "POST",
    path: "/v1/sources/most_recent_source_actor_catalog",
    inputSchema: sourceIdBody,
    call: (c, i) => c.getMostRecentSourceActorCatalog(i),
  }),
  op({
    name: "search_sources",
    description: "Search sources.",
    method: "POST",
    path: "/v1/sources/search",
    inputSchema: body(jsonBody),
    call: (c, i) => c.searchSources(i.body),
  }),
  op({
    name: "update_source",
    description: "Update a source.",
    method: "POST",
    path: "/v1/sources/update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.updateSource(i.body),
  }),
  op({
    name: "write_discover_catalog_result",
    description: "Worker-only: write a discover catalog result back to the database.",
    method: "POST",
    path: "/v1/sources/write_discover_catalog_result",
    inputSchema: body(jsonBody),
    call: (c, i) => c.writeDiscoverCatalogResult(i.body),
  }),
  op({
    name: "create_or_update_state",
    description: "Create or update the state of a connection.",
    method: "POST",
    path: "/v1/state/create_or_update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.createOrUpdateState(i.body),
  }),
  op({
    name: "get_state",
    description: "Fetch the current state of a connection.",
    method: "POST",
    path: "/v1/state/get",
    inputSchema: connectionIdBody,
    call: (c, i) => c.getState(i),
  }),
  op({
    name: "web_backend_check_updates",
    description: "Summary of source and destination definitions that could be updated.",
    method: "POST",
    path: "/v1/web_backend/check_updates",
    inputSchema: noArgs,
    call: (c) => c.webBackendCheckUpdates(),
  }),
  op({
    name: "web_backend_create_connection",
    description: "Create a connection through the web backend.",
    method: "POST",
    path: "/v1/web_backend/connections/create",
    inputSchema: body(jsonBody),
    call: (c, i) => c.webBackendCreateConnection(i.body),
  }),
  op({
    name: "web_backend_get_connection",
    description: "Get a connection through the web backend.",
    method: "POST",
    path: "/v1/web_backend/connections/get",
    inputSchema: body(jsonBody),
    call: (c, i) => c.webBackendGetConnection(i.body),
  }),
  op({
    name: "web_backend_list_connections_for_workspace",
    description: "Return all non-deleted connections of a workspace for the web UI.",
    method: "POST",
    path: "/v1/web_backend/connections/list",
    inputSchema: body(jsonBody),
    call: (c, i) => c.webBackendListConnectionsForWorkspace(i.body),
  }),
  op({
    name: "web_backend_update_connection",
    description: "Patch-style connection update through the web backend.",
    method: "POST",
    path: "/v1/web_backend/connections/update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.webBackendUpdateConnection(i.body),
  }),
  op({
    name: "web_backend_list_geographies",
    description: "Return the geographies in which a data sync can run.",
    method: "POST",
    path: "/v1/web_backend/geographies/list",
    inputSchema: noArgs,
    call: (c) => c.webBackendListGeographies(),
  }),
  op({
    name: "get_state_type",
    description: "Fetch the current state type of a connection.",
    method: "POST",
    path: "/v1/web_backend/state/get_type",
    inputSchema: connectionIdBody,
    call: (c, i) => c.getStateType(i),
  }),
  op({
    name: "web_backend_get_workspace_state",
    description: "Return the current state of a workspace.",
    method: "POST",
    path: "/v1/web_backend/workspace/state",
    inputSchema: optionalBody,
    call: (c, i) => c.webBackendGetWorkspaceState(i.body),
  }),
  op({
    name: "create_workspace",
    description: "Create a workspace.",
    method: "POST",
    path: "/v1/workspaces/create",
    inputSchema: body(jsonBody),
    call: (c, i) => c.createWorkspace(i.body),
  }),
  op({
    name: "delete_workspace",
    description: "Delete a workspace.",
    method: "POST",
    path: "/v1/workspaces/delete",
    inputSchema: workspaceIdBody,
    call: (c, i) => c.deleteWorkspace(i),
  }),
  op({
    name: "get_workspace",
    description: "Find a workspace by ID.",
    method: "POST",
    path: "/v1/workspaces/get",
    inputSchema: workspaceIdBody,
    call: (c, i) => c.getWorkspace(i),
  }),
  op({
    name: "get_workspace_by_connection_id",
    description: "Find a workspace by connection ID.",
    method: "POST",
    path: "/v1/workspaces/get_by_connection_id",
    inputSchema: connectionIdBody,
    call: (c, i) => c.getWorkspaceByConnectionId(i),
  }),
  op({
    name: "get_workspace_by_slug",
    description: "Find a workspace by slug.",
    method: "POST",
    path: "/v1/workspaces/get_by_slug",
    inputSchema: slugBody,
    call: (c, i) => c.getWorkspaceBySlug(i),
  }),
  op({
    name: "list_workspaces",
    description: "List all workspaces registered in the deployment.",
    method: "POST",
    path: "/v1/workspaces/list",
    inputSchema: noArgs,
    call: (c) => c.listWorkspaces(),
  }),
  op({
    name: "update_workspace_feedback",
    description: "Mark the workspace feedback as done.",
    method: "POST",
    path: "/v1/workspaces/tag_feedback_status_as_done",
    inputSchema: feedbackBody,
    call: (c, i) => c.updateWorkspaceFeedback(i),
  }),
  op({
    name: "update_workspace",
    description: "Update workspace settings.",
    method: "POST",
    path: "/v1/workspaces/update",
    inputSchema: body(jsonBody),
    call: (c, i) => c.updateWorkspace(i.body),
  }),
  op({
    name: "update_workspace_name",
    description: "Update the workspace name.",
    method: "POST",
    path: "/v1/workspaces/update_name",
    inputSchema: body(jsonBody),
    call: (c, i) => c.updateWorkspaceName(i.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: AirbyteClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
