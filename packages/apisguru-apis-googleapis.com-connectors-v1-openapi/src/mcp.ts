/**
 * Semantic MCP (Model Context Protocol) server surface for the Google
 * Connectors API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to
 * {@link ConnectorsClient}.
 */
import { z } from "zod";
import { ConnectorsClient } from "./client";

/** A single MCP tool exposing one Connectors operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: ConnectorsClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: ConnectorsClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodTypeAny>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: ConnectorsClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas ---------------------------------------------

const resourceName = z
  .string()
  .min(3)
  .max(1024)
  .regex(/^[A-Za-z0-9_./-]+$/, "Resource names may only contain letters, digits, '_', '.', '/' and '-'")
  .describe("Fully qualified Google Cloud resource name, e.g. projects/p/locations/l/connections/c");

const parentName = resourceName.describe("Parent resource name, e.g. projects/p/locations/l");

const pageSize = z.number().int().positive().max(1000).optional().describe("Maximum number of results per page");
const pageToken = z.string().min(1).optional().describe("Token for the next page of results");
const filter = z.string().min(1).optional().describe("AIP-160 filter expression");
const orderBy = z.string().min(1).optional().describe("Field used to order the results");
const updateMask = z
  .string()
  .min(1)
  .optional()
  .describe("Comma separated list of fields to update, relative to the resource");

const jsonObject = z.record(z.string(), z.unknown());

const managedZoneSchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    dns: z.string().optional(),
    targetProject: z.string().optional(),
    targetVpc: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
  })
  .strict()
  .describe("Managed DNS zone resource");

const connectionSchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    connectorVersion: z.string().optional(),
    configVariables: z.array(jsonObject).optional(),
    authConfig: jsonObject.optional(),
    destinationConfigs: z.array(jsonObject).optional(),
    serviceAccount: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
    suspended: z.boolean().optional(),
  })
  .strict()
  .describe("Connectors connection resource");

const customConnectorSchema = z
  .object({
    name: z.string().optional(),
    displayName: z.string().optional(),
    description: z.string().optional(),
    customConnectorType: z.enum(["CUSTOM_CONNECTOR_TYPE_UNSPECIFIED", "OPEN_API", "PROTO"]).optional(),
    activeConnectorVersions: z.array(z.string()).optional(),
    labels: z.record(z.string(), z.string()).optional(),
    logo: z.string().optional(),
  })
  .strict()
  .describe("Customer-defined connector resource");

const customConnectorVersionSchema = z
  .object({
    name: z.string().optional(),
    authConfig: jsonObject.optional(),
    backendVariableTemplates: z.array(jsonObject).optional(),
    destinationConfigs: z.array(jsonObject).optional(),
    enableBackendDestinationConfig: z.boolean().optional(),
    serviceAccount: z.string().optional(),
    specLocation: z.string().optional(),
    state: z.enum(["STATE_UNSPECIFIED", "ACTIVE", "DEPRECATED"]).optional(),
    labels: z.record(z.string(), z.string()).optional(),
  })
  .strict()
  .describe("A specific version of a customer-defined connector");

const endpointAttachmentSchema = z
  .object({
    name: z.string().optional(),
    description: z.string().optional(),
    serviceAttachment: z.string().optional(),
    labels: z.record(z.string(), z.string()).optional(),
  })
  .strict()
  .describe("Private Service Connect endpoint attachment resource");

const eventSubscriptionSchema = z
  .object({
    name: z.string().optional(),
    eventTypeId: z.string().optional(),
    destination: jsonObject.optional(),
    jms: jsonObject.optional(),
    subscriber: z.string().optional(),
    subscriberLink: z.string().optional(),
    status: jsonObject.optional(),
  })
  .strict()
  .describe("Event subscription resource");

const emptyRequestSchema = z.object({}).strict().describe("Empty request message");

const listenEventRequestSchema = z
  .object({ payload: jsonObject.optional() })
  .strict()
  .describe("Request carrying the event payload to listen for");

const iamPolicySchema = z
  .object({
    version: z.number().int().nonnegative().optional(),
    bindings: z
      .array(
        z
          .object({
            role: z.string().optional(),
            members: z.array(z.string()).optional(),
            condition: jsonObject.optional(),
          })
          .strict()
      )
      .optional(),
    auditConfigs: z.array(jsonObject).optional(),
    etag: z.string().optional(),
  })
  .strict()
  .describe("IAM policy document");

const setIamPolicyRequestSchema = z
  .object({ policy: iamPolicySchema.optional(), updateMask: updateMask })
  .strict()
  .describe("Request to replace the IAM policy of a resource");

const testIamPermissionsRequestSchema = z
  .object({ permissions: z.array(z.string().min(1)).optional() })
  .strict()
  .describe("Request listing the permissions to check");

// ---- tools ----------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "delete_operation",
    description: "Deletes a long-running operation, optionally cascading to child connector versions.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, force: z.boolean().optional() }).strict(),
    handler: (input, client) => client.deleteOperation(input.name, { force: input.force }),
  }),
  defineTool({
    name: "get_event_type",
    description: "Gets details of a single event type published by a connector version.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: resourceName,
        view: z
          .enum(["CONNECTOR_VERSION_VIEW_UNSPECIFIED", "CONNECTOR_VERSION_VIEW_BASIC", "CONNECTOR_VERSION_VIEW_FULL"])
          .optional(),
      })
      .strict(),
    handler: (input, client) => client.getEventType(input.name, { view: input.view }),
  }),
  defineTool({
    name: "patch_managed_zone",
    description: "Updates the parameters of a single managed zone.",
    method: "PATCH",
    path: "/v1/{name}",
    inputSchema: z.object({ name: resourceName, updateMask, body: managedZoneSchema }).strict(),
    handler: (input, client) => client.patchManagedZone(input.name, input.body, { updateMask: input.updateMask }),
  }),
  defineTool({
    name: "list_locations",
    description: "Lists information about the supported locations for the service.",
    method: "GET",
    path: "/v1/{name}/locations",
    inputSchema: z.object({ name: resourceName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listLocations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "list_operations",
    description: "Lists operations that match the specified filter in the request.",
    method: "GET",
    path: "/v1/{name}/operations",
    inputSchema: z.object({ name: resourceName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listOperations(input.name, { filter: input.filter, pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "cancel_operation",
    description: "Starts asynchronous cancellation on a long-running operation.",
    method: "POST",
    path: "/v1/{name}:cancel",
    inputSchema: z.object({ name: resourceName, body: emptyRequestSchema.optional() }).strict(),
    handler: (input, client) => client.cancelOperation(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "get_action",
    description: "Gets a runtime action schema exposed by a connection.",
    method: "GET",
    path: "/v1/{name}:getAction",
    inputSchema: z.object({ name: resourceName, actionId: z.string().min(1).optional() }).strict(),
    handler: (input, client) => client.getAction(input.name, { actionId: input.actionId }),
  }),
  defineTool({
    name: "get_entity_type",
    description: "Gets a runtime entity type schema exposed by a connection.",
    method: "GET",
    path: "/v1/{name}:getEntityType",
    inputSchema: z.object({ name: resourceName, entityId: z.string().min(1).optional() }).strict(),
    handler: (input, client) => client.getEntityType(input.name, { entityId: input.entityId }),
  }),
  defineTool({
    name: "list_actions",
    description: "Lists runtime action schemas of a connection's schema metadata.",
    method: "GET",
    path: "/v1/{name}:listActions",
    inputSchema: z
      .object({
        name: resourceName,
        filter,
        pageSize,
        pageToken,
        view: z.enum(["VIEW_UNSPECIFIED", "BASIC"]).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listActions(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "list_entity_types",
    description: "Lists runtime entity type schemas of a connection's schema metadata.",
    method: "GET",
    path: "/v1/{name}:listEntityTypes",
    inputSchema: z
      .object({
        name: resourceName,
        filter,
        pageSize,
        pageToken,
        view: z.enum(["VIEW_UNSPECIFIED", "BASIC"]).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listEntityTypes(input.name, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "refresh_connection_schema_metadata",
    description: "Refreshes the runtime schema of a connection.",
    method: "POST",
    path: "/v1/{name}:refresh",
    inputSchema: z.object({ name: resourceName, body: emptyRequestSchema.optional() }).strict(),
    handler: (input, client) => client.refreshConnectionSchemaMetadata(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "repair_eventing",
    description: "Repairs eventing related event subscriptions of a connection.",
    method: "POST",
    path: "/v1/{name}:repairEventing",
    inputSchema: z.object({ name: resourceName, body: emptyRequestSchema.optional() }).strict(),
    handler: (input, client) => client.repairEventing(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "retry_event_subscription",
    description: "Retries the registration of an event subscription.",
    method: "POST",
    path: "/v1/{name}:retry",
    inputSchema: z.object({ name: resourceName, body: emptyRequestSchema.optional() }).strict(),
    handler: (input, client) => client.retryEventSubscription(input.name, input.body ?? {}),
  }),
  defineTool({
    name: "list_connections",
    description: "Lists connections in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/connections",
    inputSchema: z
      .object({
        parent: parentName,
        filter,
        orderBy,
        pageSize,
        pageToken,
        view: z.enum(["CONNECTION_VIEW_UNSPECIFIED", "BASIC", "FULL"]).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listConnections(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "create_connection",
    description: "Creates a new connection in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/connections",
    inputSchema: z.object({ parent: parentName, connectionId: z.string().min(1).optional(), body: connectionSchema }).strict(),
    handler: (input, client) =>
      client.createConnection(input.parent, input.body, { connectionId: input.connectionId }),
  }),
  defineTool({
    name: "list_connectors",
    description: "Lists connectors published by a provider.",
    method: "GET",
    path: "/v1/{parent}/connectors",
    inputSchema: z.object({ parent: parentName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listConnectors(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_custom_connector_versions",
    description: "Lists custom connector versions in a given project.",
    method: "GET",
    path: "/v1/{parent}/customConnectorVersions",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listCustomConnectorVersions(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "create_custom_connector_version",
    description: "Creates a new custom connector version in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/customConnectorVersions",
    inputSchema: z
      .object({
        parent: parentName,
        customConnectorVersionId: z.string().min(1).optional(),
        body: customConnectorVersionSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.createCustomConnectorVersion(input.parent, input.body, {
        customConnectorVersionId: input.customConnectorVersionId,
      }),
  }),
  defineTool({
    name: "list_custom_connectors",
    description: "Lists custom connectors in a given project.",
    method: "GET",
    path: "/v1/{parent}/customConnectors",
    inputSchema: z.object({ parent: parentName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listCustomConnectors(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_custom_connector",
    description: "Creates a new custom connector in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/customConnectors",
    inputSchema: z
      .object({ parent: parentName, customConnectorId: z.string().min(1).optional(), body: customConnectorSchema })
      .strict(),
    handler: (input, client) =>
      client.createCustomConnector(input.parent, input.body, { customConnectorId: input.customConnectorId }),
  }),
  defineTool({
    name: "list_endpoint_attachments",
    description: "Lists endpoint attachments in a given project.",
    method: "GET",
    path: "/v1/{parent}/endpointAttachments",
    inputSchema: z.object({ parent: parentName, filter, orderBy, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listEndpointAttachments(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_endpoint_attachment",
    description: "Creates a new endpoint attachment in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/endpointAttachments",
    inputSchema: z
      .object({
        parent: parentName,
        endpointAttachmentId: z.string().min(1).optional(),
        body: endpointAttachmentSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.createEndpointAttachment(input.parent, input.body, {
        endpointAttachmentId: input.endpointAttachmentId,
      }),
  }),
  defineTool({
    name: "list_event_subscriptions",
    description: "Lists event subscriptions in a given project, location and connection.",
    method: "GET",
    path: "/v1/{parent}/eventSubscriptions",
    inputSchema: z.object({ parent: parentName, filter, orderBy, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listEventSubscriptions(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_event_subscription",
    description: "Creates a new event subscription in a given project, location and connection.",
    method: "POST",
    path: "/v1/{parent}/eventSubscriptions",
    inputSchema: z
      .object({
        parent: parentName,
        eventSubscriptionId: z.string().min(1).optional(),
        body: eventSubscriptionSchema,
      })
      .strict(),
    handler: (input, client) =>
      client.createEventSubscription(input.parent, input.body, {
        eventSubscriptionId: input.eventSubscriptionId,
      }),
  }),
  defineTool({
    name: "list_event_types",
    description: "Lists event types in a given connector version.",
    method: "GET",
    path: "/v1/{parent}/eventtypes",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listEventTypes(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "list_managed_zones",
    description: "Lists managed zones in a given project.",
    method: "GET",
    path: "/v1/{parent}/managedZones",
    inputSchema: z.object({ parent: parentName, filter, orderBy, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listManagedZones(input.parent, {
        filter: input.filter,
        orderBy: input.orderBy,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "create_managed_zone",
    description: "Creates a new managed zone in a given project and location.",
    method: "POST",
    path: "/v1/{parent}/managedZones",
    inputSchema: z.object({ parent: parentName, managedZoneId: z.string().min(1).optional(), body: managedZoneSchema }).strict(),
    handler: (input, client) =>
      client.createManagedZone(input.parent, input.body, { managedZoneId: input.managedZoneId }),
  }),
  defineTool({
    name: "list_providers",
    description: "Lists providers in a given project and location.",
    method: "GET",
    path: "/v1/{parent}/providers",
    inputSchema: z.object({ parent: parentName, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listProviders(input.parent, { pageSize: input.pageSize, pageToken: input.pageToken }),
  }),
  defineTool({
    name: "list_runtime_action_schemas",
    description: "Lists runtime action schemas filtered by action name.",
    method: "GET",
    path: "/v1/{parent}/runtimeActionSchemas",
    inputSchema: z.object({ parent: parentName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listRuntimeActionSchemas(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_runtime_entity_schemas",
    description: "Lists runtime entity schemas filtered by entity name.",
    method: "GET",
    path: "/v1/{parent}/runtimeEntitySchemas",
    inputSchema: z.object({ parent: parentName, filter, pageSize, pageToken }).strict(),
    handler: (input, client) =>
      client.listRuntimeEntitySchemas(input.parent, {
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "list_connector_versions",
    description: "Lists connector versions of a connector.",
    method: "GET",
    path: "/v1/{parent}/versions",
    inputSchema: z
      .object({
        parent: parentName,
        pageSize,
        pageToken,
        view: z
          .enum(["CONNECTOR_VERSION_VIEW_UNSPECIFIED", "CONNECTOR_VERSION_VIEW_BASIC", "CONNECTOR_VERSION_VIEW_FULL"])
          .optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.listConnectorVersions(input.parent, {
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        view: input.view,
      }),
  }),
  defineTool({
    name: "listen_event",
    description: "Listens to an event on a connection resource path.",
    method: "POST",
    path: "/v1/{resourcePath}:listenEvent",
    inputSchema: z.object({ resourcePath: resourceName, body: listenEventRequestSchema }).strict(),
    handler: (input, client) => client.listenEvent(input.resourcePath, input.body),
  }),
  defineTool({
    name: "get_iam_policy",
    description: "Gets the access control policy for a resource.",
    method: "GET",
    path: "/v1/{resource}:getIamPolicy",
    inputSchema: z
      .object({
        resource: resourceName,
        "options.requestedPolicyVersion": z.number().int().min(0).max(3).optional(),
      })
      .strict(),
    handler: (input, client) =>
      client.getIamPolicy(input.resource, {
        "options.requestedPolicyVersion": input["options.requestedPolicyVersion"],
      }),
  }),
  defineTool({
    name: "set_iam_policy",
    description: "Sets the access control policy on the specified resource.",
    method: "POST",
    path: "/v1/{resource}:setIamPolicy",
    inputSchema: z.object({ resource: resourceName, body: setIamPolicyRequestSchema }).strict(),
    handler: (input, client) => client.setIamPolicy(input.resource, input.body),
  }),
  defineTool({
    name: "test_iam_permissions",
    description: "Returns permissions that a caller has on the specified resource.",
    method: "POST",
    path: "/v1/{resource}:testIamPermissions",
    inputSchema: z.object({ resource: resourceName, body: testIamPermissionsRequestSchema }).strict(),
    handler: (input, client) => client.testIamPermissions(input.resource, input.body),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: ConnectorsClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
