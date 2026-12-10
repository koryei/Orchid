import { z } from "zod";
import {
  ApiError,
  CustomerInsightsClient,
  SDK_ENDPOINTS,
  type AuthorizationPolicyResourceFormat,
  type ConnectorMappingResourceFormat,
  type ConnectorResourceFormat,
  type GetImageUploadUrlInput,
  type Hub,
  type InteractionResourceFormat,
  type KpiResourceFormat,
  type LinkResourceFormat,
  type ProfileResourceFormat,
  type RelationshipLinkResourceFormat,
  type RelationshipResourceFormat,
  type RoleAssignmentResourceFormat,
  type ViewResourceFormat,
} from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Customer Insights API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-customer-insights-2017-01-01-swagger";
const SERVER_VERSION = "0.0.1";

/** Resolve the HTTP method, path template and operation id of a known operation. */
function op(operationId: string): { method: string; path: string; operationId: string } {
  const found = SDK_ENDPOINTS.find((entry) => entry.operationId === operationId);
  if (!found) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return { method: found.method, path: found.path, operationId: found.operationId };
}

function textResult(data: unknown): McpToolResult {
  if (data === undefined || data === null) {
    return { content: [{ type: "text", text: "null" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

/**
 * Request-body schema. The OpenAPI document describes deeply nested ARM
 * payloads; the MCP boundary validates that the caller supplies a JSON object
 * and leaves field-level constraints to the service, surfacing its errors.
 */
function bodySchema<T>(description: string): z.ZodType<T> {
  const schema = z.record(z.string(), z.unknown()).describe(description);
  return schema as unknown as z.ZodType<T>;
}

/** One declarative tool definition, bound to a client at server build time. */
function tool<S extends z.ZodTypeAny>(def: {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: S;
  readonly run: (client: CustomerInsightsClient, input: z.output<S>) => Promise<unknown>;
}): (client: CustomerInsightsClient) => McpTool {
  return (client) => ({
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = def.inputSchema.safeParse(input);
      if (!parsed.success) {
        return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
      }
      try {
        return textResult(await def.run(client, parsed.data));
      } catch (error) {
        return errorResult(error);
      }
    },
  });
}

const subscriptionId = z
  .string()
  .min(1)
  .describe("Gets subscription credentials which uniquely identify the Azure subscription.");
const resourceGroupName = z.string().min(1).describe("The name of the resource group.");
const hubName = z
  .string()
  .min(1)
  .max(64)
  .describe(
    "The name of the hub. Hub names must be unique. They are limited to 63 characters and must contain only letters, numbers and the '-' character, and must start with a letter."
  );

/** Path parameters shared by every hub-scoped operation. */
const hubScope = {
  resourceGroupName,
  hubName,
  subscriptionId,
};

const localeCode = z.string().optional().describe("Locale of the entity to retrieve, default is en-us.");

const authorizationPolicyName = z
  .string()
  .min(1)
  .max(50)
  .describe("The name of the authorization policy.");
const connectorName = z.string().min(1).max(128).describe("The name of the connector.");
const mappingName = z.string().min(1).max(128).describe("The name of the connector mapping.");
const interactionName = z.string().min(1).max(128).describe("The name of the interaction.");
const kpiName = z.string().min(1).max(512).describe("The name of the KPI.");
const linkName = z.string().min(1).max(512).describe("The name of the link.");
const profileName = z.string().min(1).max(128).describe("The name of the profile.");
const relationshipLinkName = z.string().min(1).max(512).describe("The name of the relationship link.");
const relationshipName = z.string().min(1).max(512).describe("The name of the relationship.");
const assignmentName = z.string().min(1).max(128).describe("The name of the role assignment.");
const viewName = z.string().min(1).max(512).describe("The name of the view.");
const userId = z.string().min(1).describe("The user ID. Use * to retrieve hub level entities.");
const widgetTypeName = z.string().min(1).describe("The name of the widget type.");

const hubScopeSchema = z.object(hubScope).strict();

const operationsList = tool({
  name: "operations_list",
  description: "Lists all of the available Customer Insights REST API operations.",
  ...op("Operations_List"),
  inputSchema: z.object({}).strict(),
  run: (client) => client.listOperations(),
});

const hubsList = tool({
  name: "hubs_list",
  description: "Gets all hubs in the specified subscription.",
  ...op("Hubs_List"),
  inputSchema: z.object({ subscriptionId }).strict(),
  run: (client, input) => client.listHubs(input.subscriptionId),
});

const hubsListByResourceGroup = tool({
  name: "hubs_list_by_resource_group",
  description: "Gets all the hubs in a resource group.",
  ...op("Hubs_ListByResourceGroup"),
  inputSchema: z.object({ resourceGroupName, subscriptionId }).strict(),
  run: (client, input) => client.listHubsByResourceGroup(input.resourceGroupName, input.subscriptionId),
});

const hubsDelete = tool({
  name: "hubs_delete",
  description: "Deletes the specified hub.",
  ...op("Hubs_Delete"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.deleteHub(input),
});

const hubsGet = tool({
  name: "hubs_get",
  description: "Gets information about the specified hub.",
  ...op("Hubs_Get"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.getHub(input),
});

const hubsUpdate = tool({
  name: "hubs_update",
  description: "Updates a Hub.",
  ...op("Hubs_Update"),
  inputSchema: hubScopeSchema.extend({
    body: bodySchema<Hub>("Parameters supplied to the Update Hub operation."),
  }),
  run: (client, input) => client.updateHub(input, input.body),
});

const hubsCreateOrUpdate = tool({
  name: "hubs_create_or_update",
  description: "Creates a hub, or updates an existing hub.",
  ...op("Hubs_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    body: bodySchema<Hub>("Parameters supplied to the CreateOrUpdate Hub operation."),
  }),
  run: (client, input) => client.createOrUpdateHub(input, input.body),
});

const authorizationPoliciesListByHub = tool({
  name: "authorization_policies_list_by_hub",
  description: "Gets all the authorization policies in a specified hub.",
  ...op("AuthorizationPolicies_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listAuthorizationPolicies(input),
});

const authorizationPoliciesGet = tool({
  name: "authorization_policies_get",
  description: "Gets an authorization policy in the hub.",
  ...op("AuthorizationPolicies_Get"),
  inputSchema: hubScopeSchema.extend({ authorizationPolicyName }),
  run: (client, input) => client.getAuthorizationPolicy(input),
});

const authorizationPoliciesCreateOrUpdate = tool({
  name: "authorization_policies_create_or_update",
  description: "Creates an authorization policy or updates an existing authorization policy.",
  ...op("AuthorizationPolicies_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    authorizationPolicyName,
    body: bodySchema<AuthorizationPolicyResourceFormat>(
      "Parameters supplied to the CreateOrUpdate authorization policy operation."
    ),
  }),
  run: (client, input) => client.createOrUpdateAuthorizationPolicy(input, input.body),
});

const authorizationPoliciesRegeneratePrimaryKey = tool({
  name: "authorization_policies_regenerate_primary_key",
  description: "Regenerates the primary policy key of the specified authorization policy.",
  ...op("AuthorizationPolicies_RegeneratePrimaryKey"),
  inputSchema: hubScopeSchema.extend({ authorizationPolicyName }),
  run: (client, input) => client.regeneratePrimaryKey(input),
});

const authorizationPoliciesRegenerateSecondaryKey = tool({
  name: "authorization_policies_regenerate_secondary_key",
  description: "Regenerates the secondary policy key of the specified authorization policy.",
  ...op("AuthorizationPolicies_RegenerateSecondaryKey"),
  inputSchema: hubScopeSchema.extend({ authorizationPolicyName }),
  run: (client, input) => client.regenerateSecondaryKey(input),
});

const connectorsListByHub = tool({
  name: "connectors_list_by_hub",
  description: "Gets all the connectors in the specified hub.",
  ...op("Connectors_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listConnectors(input),
});

const connectorsDelete = tool({
  name: "connectors_delete",
  description: "Deletes a connector in the hub.",
  ...op("Connectors_Delete"),
  inputSchema: hubScopeSchema.extend({ connectorName }),
  run: (client, input) => client.deleteConnector(input),
});

const connectorsGet = tool({
  name: "connectors_get",
  description: "Gets a connector in the hub.",
  ...op("Connectors_Get"),
  inputSchema: hubScopeSchema.extend({ connectorName }),
  run: (client, input) => client.getConnector(input),
});

const connectorsCreateOrUpdate = tool({
  name: "connectors_create_or_update",
  description: "Creates a connector or updates an existing connector in the hub.",
  ...op("Connectors_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    connectorName,
    body: bodySchema<ConnectorResourceFormat>(
      "Parameters supplied to the CreateOrUpdate Connector operation."
    ),
  }),
  run: (client, input) => client.createOrUpdateConnector(input, input.body),
});

const connectorMappingsListByConnector = tool({
  name: "connector_mappings_list_by_connector",
  description: "Gets all the connector mappings in the specified connector.",
  ...op("ConnectorMappings_ListByConnector"),
  inputSchema: hubScopeSchema.extend({ connectorName }),
  run: (client, input) => client.listConnectorMappings(input),
});

const connectorMappingsDelete = tool({
  name: "connector_mappings_delete",
  description: "Deletes a connector mapping in the connector.",
  ...op("ConnectorMappings_Delete"),
  inputSchema: hubScopeSchema.extend({ connectorName, mappingName }),
  run: (client, input) => client.deleteConnectorMapping(input),
});

const connectorMappingsGet = tool({
  name: "connector_mappings_get",
  description: "Gets a connector mapping in the connector.",
  ...op("ConnectorMappings_Get"),
  inputSchema: hubScopeSchema.extend({ connectorName, mappingName }),
  run: (client, input) => client.getConnectorMapping(input),
});

const connectorMappingsCreateOrUpdate = tool({
  name: "connector_mappings_create_or_update",
  description: "Creates a connector mapping or updates an existing connector mapping in the connector.",
  ...op("ConnectorMappings_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    connectorName,
    mappingName,
    body: bodySchema<ConnectorMappingResourceFormat>(
      "Parameters supplied to the CreateOrUpdate Connector Mapping operation."
    ),
  }),
  run: (client, input) => client.createOrUpdateConnectorMapping(input, input.body),
});

const imagesGetUploadUrlForData = tool({
  name: "images_get_upload_url_for_data",
  description: "Gets data image upload URL.",
  ...op("Images_GetUploadUrlForData"),
  inputSchema: hubScopeSchema.extend({
    body: bodySchema<GetImageUploadUrlInput>(
      "Parameters supplied to the GetUploadUrlForData operation."
    ),
  }),
  run: (client, input) => client.getUploadUrlForData(input, input.body),
});

const imagesGetUploadUrlForEntityType = tool({
  name: "images_get_upload_url_for_entity_type",
  description: "Gets entity type (profile or interaction) image upload URL.",
  ...op("Images_GetUploadUrlForEntityType"),
  inputSchema: hubScopeSchema.extend({
    body: bodySchema<GetImageUploadUrlInput>(
      "Parameters supplied to the GetUploadUrlForEntityType operation."
    ),
  }),
  run: (client, input) => client.getUploadUrlForEntityType(input, input.body),
});

const interactionsListByHub = tool({
  name: "interactions_list_by_hub",
  description: "Gets all interactions in the hub.",
  ...op("Interactions_ListByHub"),
  inputSchema: hubScopeSchema.extend({ localeCode }).strict(),
  run: (client, input) => client.listInteractions(input, { localeCode: input.localeCode }),
});

const interactionsGet = tool({
  name: "interactions_get",
  description: "Gets information about the specified interaction.",
  ...op("Interactions_Get"),
  inputSchema: hubScopeSchema.extend({ interactionName, localeCode }).strict(),
  run: (client, input) => client.getInteraction(input, { localeCode: input.localeCode }),
});

const interactionsCreateOrUpdate = tool({
  name: "interactions_create_or_update",
  description: "Creates an interaction or updates an existing interaction within a hub.",
  ...op("Interactions_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    interactionName,
    body: bodySchema<InteractionResourceFormat>(
      "Parameters supplied to the CreateOrUpdate Interaction operation."
    ),
  }),
  run: (client, input) => client.createOrUpdateInteraction(input, input.body),
});

const interactionsSuggestRelationshipLinks = tool({
  name: "interactions_suggest_relationship_links",
  description: "Suggests relationships to create relationship links.",
  ...op("Interactions_SuggestRelationshipLinks"),
  inputSchema: hubScopeSchema.extend({ interactionName }),
  run: (client, input) => client.suggestRelationshipLinks(input),
});

const kpiListByHub = tool({
  name: "kpi_list_by_hub",
  description: "Gets all the KPIs in the specified hub.",
  ...op("Kpi_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listKpis(input),
});

const kpiDelete = tool({
  name: "kpi_delete",
  description: "Deletes a KPI in the hub.",
  ...op("Kpi_Delete"),
  inputSchema: hubScopeSchema.extend({ kpiName }),
  run: (client, input) => client.deleteKpi(input),
});

const kpiGet = tool({
  name: "kpi_get",
  description: "Gets a KPI in the hub.",
  ...op("Kpi_Get"),
  inputSchema: hubScopeSchema.extend({ kpiName }),
  run: (client, input) => client.getKpi(input),
});

const kpiCreateOrUpdate = tool({
  name: "kpi_create_or_update",
  description: "Creates a KPI or updates an existing KPI in the hub.",
  ...op("Kpi_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    kpiName,
    body: bodySchema<KpiResourceFormat>("Parameters supplied to the create/update KPI operation."),
  }),
  run: (client, input) => client.createOrUpdateKpi(input, input.body),
});

const kpiReprocess = tool({
  name: "kpi_reprocess",
  description: "Reprocesses the Kpi values of the specified KPI.",
  ...op("Kpi_Reprocess"),
  inputSchema: hubScopeSchema.extend({ kpiName }),
  run: (client, input) => client.reprocessKpi(input),
});

const linksListByHub = tool({
  name: "links_list_by_hub",
  description: "Gets all the links in the specified hub.",
  ...op("Links_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listLinks(input),
});

const linksDelete = tool({
  name: "links_delete",
  description: "Deletes a link in the hub.",
  ...op("Links_Delete"),
  inputSchema: hubScopeSchema.extend({ linkName }),
  run: (client, input) => client.deleteLink(input),
});

const linksGet = tool({
  name: "links_get",
  description: "Gets a link in the hub.",
  ...op("Links_Get"),
  inputSchema: hubScopeSchema.extend({ linkName }),
  run: (client, input) => client.getLink(input),
});

const linksCreateOrUpdate = tool({
  name: "links_create_or_update",
  description: "Creates a link or updates an existing link in the hub.",
  ...op("Links_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    linkName,
    body: bodySchema<LinkResourceFormat>("Parameters supplied to the CreateOrUpdate Link operation."),
  }),
  run: (client, input) => client.createOrUpdateLink(input, input.body),
});

const profilesListByHub = tool({
  name: "profiles_list_by_hub",
  description: "Gets all profile in the hub.",
  ...op("Profiles_ListByHub"),
  inputSchema: hubScopeSchema.extend({ localeCode }).strict(),
  run: (client, input) => client.listProfiles(input, { localeCode: input.localeCode }),
});

const profilesDelete = tool({
  name: "profiles_delete",
  description: "Deletes a profile within a hub.",
  ...op("Profiles_Delete"),
  inputSchema: hubScopeSchema.extend({ profileName, localeCode }).strict(),
  run: (client, input) => client.deleteProfile(input, { localeCode: input.localeCode }),
});

const profilesGet = tool({
  name: "profiles_get",
  description: "Gets information about the specified profile.",
  ...op("Profiles_Get"),
  inputSchema: hubScopeSchema.extend({ profileName, localeCode }).strict(),
  run: (client, input) => client.getProfile(input, { localeCode: input.localeCode }),
});

const profilesCreateOrUpdate = tool({
  name: "profiles_create_or_update",
  description: "Creates a profile within a Hub, or updates an existing profile.",
  ...op("Profiles_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    profileName,
    body: bodySchema<ProfileResourceFormat>(
      "Parameters supplied to the create/update Profile type operation."
    ),
  }),
  run: (client, input) => client.createOrUpdateProfile(input, input.body),
});

const profilesGetEnrichingKpis = tool({
  name: "profiles_get_enriching_kpis",
  description:
    "Gets the KPIs that enrich the profile Type identified by the supplied name. Enrichment happens through participants of the Interaction on an Interaction KPI and through Relationships for Profile KPIs.",
  ...op("Profiles_GetEnrichingKpis"),
  inputSchema: hubScopeSchema.extend({ profileName }),
  run: (client, input) => client.getEnrichingKpis(input),
});

const relationshipLinksListByHub = tool({
  name: "relationship_links_list_by_hub",
  description: "Gets all relationship links in the hub.",
  ...op("RelationshipLinks_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listRelationshipLinks(input),
});

const relationshipLinksDelete = tool({
  name: "relationship_links_delete",
  description: "Deletes a relationship link within a hub.",
  ...op("RelationshipLinks_Delete"),
  inputSchema: hubScopeSchema.extend({ relationshipLinkName }),
  run: (client, input) => client.deleteRelationshipLink(input),
});

const relationshipLinksGet = tool({
  name: "relationship_links_get",
  description: "Gets information about the specified relationship Link.",
  ...op("RelationshipLinks_Get"),
  inputSchema: hubScopeSchema.extend({ relationshipLinkName }),
  run: (client, input) => client.getRelationshipLink(input),
});

const relationshipLinksCreateOrUpdate = tool({
  name: "relationship_links_create_or_update",
  description: "Creates a relationship link or updates an existing relationship link within a hub.",
  ...op("RelationshipLinks_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    relationshipLinkName,
    body: bodySchema<RelationshipLinkResourceFormat>(
      "Parameters supplied to the CreateOrUpdate relationship link operation."
    ),
  }),
  run: (client, input) => client.createOrUpdateRelationshipLink(input, input.body),
});

const relationshipsListByHub = tool({
  name: "relationships_list_by_hub",
  description: "Gets all relationships in the hub.",
  ...op("Relationships_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listRelationships(input),
});

const relationshipsDelete = tool({
  name: "relationships_delete",
  description: "Deletes a relationship within a hub.",
  ...op("Relationships_Delete"),
  inputSchema: hubScopeSchema.extend({ relationshipName }),
  run: (client, input) => client.deleteRelationship(input),
});

const relationshipsGet = tool({
  name: "relationships_get",
  description: "Gets information about the specified relationship.",
  ...op("Relationships_Get"),
  inputSchema: hubScopeSchema.extend({ relationshipName }),
  run: (client, input) => client.getRelationship(input),
});

const relationshipsCreateOrUpdate = tool({
  name: "relationships_create_or_update",
  description: "Creates a relationship or updates an existing relationship within a hub.",
  ...op("Relationships_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    relationshipName,
    body: bodySchema<RelationshipResourceFormat>(
      "Parameters supplied to the CreateOrUpdate Relationship operation."
    ),
  }),
  run: (client, input) => client.createOrUpdateRelationship(input, input.body),
});

const roleAssignmentsListByHub = tool({
  name: "role_assignments_list_by_hub",
  description: "Gets all the role assignments for the specified hub.",
  ...op("RoleAssignments_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listRoleAssignments(input),
});

const roleAssignmentsDelete = tool({
  name: "role_assignments_delete",
  description: "Deletes the role assignment in the hub.",
  ...op("RoleAssignments_Delete"),
  inputSchema: hubScopeSchema.extend({ assignmentName }),
  run: (client, input) => client.deleteRoleAssignment(input),
});

const roleAssignmentsGet = tool({
  name: "role_assignments_get",
  description: "Gets the role assignment in the hub.",
  ...op("RoleAssignments_Get"),
  inputSchema: hubScopeSchema.extend({ assignmentName }),
  run: (client, input) => client.getRoleAssignment(input),
});

const roleAssignmentsCreateOrUpdate = tool({
  name: "role_assignments_create_or_update",
  description: "Creates or updates a role assignment in the hub.",
  ...op("RoleAssignments_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    assignmentName,
    body: bodySchema<RoleAssignmentResourceFormat>(
      "Parameters supplied to the CreateOrUpdate RoleAssignment operation."
    ),
  }),
  run: (client, input) => client.createOrUpdateRoleAssignment(input, input.body),
});

const rolesListByHub = tool({
  name: "roles_list_by_hub",
  description: "Gets all the roles for the hub.",
  ...op("Roles_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listRoles(input),
});

const viewsListByHub = tool({
  name: "views_list_by_hub",
  description: "Gets all available views for given user in the specified hub.",
  ...op("Views_ListByHub"),
  inputSchema: hubScopeSchema.extend({ userId }),
  run: (client, input) => client.listViews(input),
});

const viewsDelete = tool({
  name: "views_delete",
  description: "Deletes a view in the specified hub.",
  ...op("Views_Delete"),
  inputSchema: hubScopeSchema.extend({ viewName, userId }),
  run: (client, input) => client.deleteView(input),
});

const viewsGet = tool({
  name: "views_get",
  description: "Gets a view in the hub.",
  ...op("Views_Get"),
  inputSchema: hubScopeSchema.extend({ viewName, userId }),
  run: (client, input) => client.getView(input),
});

const viewsCreateOrUpdate = tool({
  name: "views_create_or_update",
  description: "Creates a view or updates an existing view in the hub.",
  ...op("Views_CreateOrUpdate"),
  inputSchema: hubScopeSchema.extend({
    viewName,
    body: bodySchema<ViewResourceFormat>("Parameters supplied to the CreateOrUpdate View operation."),
  }),
  run: (client, input) => client.createOrUpdateView(input, input.body),
});

const widgetTypesListByHub = tool({
  name: "widget_types_list_by_hub",
  description: "Gets all available widget types in the specified hub.",
  ...op("WidgetTypes_ListByHub"),
  inputSchema: hubScopeSchema,
  run: (client, input) => client.listWidgetTypes(input),
});

const widgetTypesGet = tool({
  name: "widget_types_get",
  description: "Gets a widget type in the specified hub.",
  ...op("WidgetTypes_Get"),
  inputSchema: hubScopeSchema.extend({ widgetTypeName }),
  run: (client, input) => client.getWidgetType(input),
});

const TOOL_DEFINITIONS = [
  operationsList,
  hubsList,
  hubsListByResourceGroup,
  hubsDelete,
  hubsGet,
  hubsUpdate,
  hubsCreateOrUpdate,
  authorizationPoliciesListByHub,
  authorizationPoliciesGet,
  authorizationPoliciesCreateOrUpdate,
  authorizationPoliciesRegeneratePrimaryKey,
  authorizationPoliciesRegenerateSecondaryKey,
  connectorsListByHub,
  connectorsDelete,
  connectorsGet,
  connectorsCreateOrUpdate,
  connectorMappingsListByConnector,
  connectorMappingsDelete,
  connectorMappingsGet,
  connectorMappingsCreateOrUpdate,
  imagesGetUploadUrlForData,
  imagesGetUploadUrlForEntityType,
  interactionsListByHub,
  interactionsGet,
  interactionsCreateOrUpdate,
  interactionsSuggestRelationshipLinks,
  kpiListByHub,
  kpiDelete,
  kpiGet,
  kpiCreateOrUpdate,
  kpiReprocess,
  linksListByHub,
  linksDelete,
  linksGet,
  linksCreateOrUpdate,
  profilesListByHub,
  profilesDelete,
  profilesGet,
  profilesCreateOrUpdate,
  profilesGetEnrichingKpis,
  relationshipLinksListByHub,
  relationshipLinksDelete,
  relationshipLinksGet,
  relationshipLinksCreateOrUpdate,
  relationshipsListByHub,
  relationshipsDelete,
  relationshipsGet,
  relationshipsCreateOrUpdate,
  roleAssignmentsListByHub,
  roleAssignmentsDelete,
  roleAssignmentsGet,
  roleAssignmentsCreateOrUpdate,
  rolesListByHub,
  viewsListByHub,
  viewsDelete,
  viewsGet,
  viewsCreateOrUpdate,
  widgetTypesListByHub,
  widgetTypesGet,
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: CustomerInsightsClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map((definition) => definition(client));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CustomerInsightsClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((entry) => ({
        name: entry.name,
        description: entry.description,
        inputSchema: entry.inputSchema,
      })),
    callTool: async (name, input) => {
      const found = tools.find((entry) => entry.name === name);
      if (!found) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return found.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CustomerInsightsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CustomerInsightsClient());
