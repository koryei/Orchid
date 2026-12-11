import { z } from "zod";
import {
  bindTool,
  buildMcpServer,
  buildToolCatalogue,
  type McpServer,
  type McpTool,
  type ToolFactory,
} from "@factory/core/mcp";
import { assertSafeBody } from "./guard";
import { CustomerInsightsClient, SDK_ENDPOINTS } from "./client";

export type { McpServer, McpTextContent, McpTool, McpToolResult } from "@factory/core/mcp";

const SERVER_NAME = "apisguru-apis-azure.com-customer-insights-2017-01-01-swagger";
const SERVER_VERSION = "0.0.1";

type Client = CustomerInsightsClient;

/** Marker that can never satisfy a strict tool schema. */
const REJECTED = { rejected: "unsafe input" };

/**
 * Wraps a tool schema so hostile input (prototype-polluting keys, excessive
 * nesting, oversized strings, runaway node counts) is refused before Zod walks
 * it. Preprocessing keeps the failure a normal `safeParse` error instead of a
 * thrown exception, so the MCP boundary reports `isError` rather than crashing.
 */
function guarded<S extends z.ZodTypeAny>(schema: S): S {
  const preprocessed = z.preprocess((value: unknown) => {
    try {
      assertSafeBody(value);
      return value;
    } catch {
      return REJECTED;
    }
  }, schema);
  return preprocessed as unknown as S;
}

/** Declares one client-bound MCP tool for a known OpenAPI operation id. */
function tool<S extends z.ZodTypeAny>(
  name: string,
  description: string,
  operationId: string,
  inputSchema: S,
  run: (client: Client, input: z.output<S>) => Promise<unknown>
): ToolFactory<Client> {
  return (client) =>
    bindTool(
      { name, description, operationId, inputSchema: guarded(inputSchema), run },
      SDK_ENDPOINTS,
      client
    );
}

const subscriptionId = z.string().min(1).max(256).describe("Gets subscription credentials which uniquely identify the Azure subscription.");
const resourceGroupName = z.string().min(1).max(90).describe("The name of the resource group.");
const hubName = z.string().min(1).max(64).describe("The name of the hub. Hub names must be unique. They are limited to 63 characters and must contain only letters, numbers and the '-' character, and must start with a letter.");
const localeCode = z.string().max(64).optional().describe("Locale of the entity to retrieve, default is en-us.");
const authorizationPolicyName = z.string().min(1).max(50).describe("The name of the authorization policy.");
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
const userId = z.string().min(1).max(256).describe("The user ID. Use * to retrieve hub level entities.");
const widgetTypeName = z.string().min(1).max(128).describe("The name of the widget type.");

/** Path parameters shared by every hub-scoped operation. */
const hubScope = { resourceGroupName, hubName, subscriptionId };
const hubScopeSchema = z.object(hubScope).strict();
const empty = z.object({}).strict();

/**
 * Request-body schema. The OpenAPI document describes deeply nested ARM
 * payloads; the MCP boundary validates that the caller supplies a bounded JSON
 * object and leaves field-level constraints to the service.
 */
const body = (description: string): z.ZodType<Record<string, unknown>> =>
  z.record(z.string().max(256), z.unknown()).describe(description);

/** Every OpenAPI operation as a declarative, client-bound MCP tool. */
const DEFINITIONS: readonly ToolFactory<Client>[] = [
  tool("operations_list", "Lists all of the available Customer Insights REST API operations.", "Operations_List", empty, (c) => c.listOperations()),
  tool("hubs_list", "Gets all hubs in the specified subscription.", "Hubs_List", z.object({ subscriptionId }).strict(), (c, i) => c.listHubs(i.subscriptionId)),
  tool("hubs_list_by_resource_group", "Gets all the hubs in a resource group.", "Hubs_ListByResourceGroup", z.object({ resourceGroupName, subscriptionId }).strict(), (c, i) => c.listHubsByResourceGroup(i.resourceGroupName, i.subscriptionId)),
  tool("hubs_delete", "Deletes the specified hub.", "Hubs_Delete", hubScopeSchema, (c, i) => c.deleteHub(i)),
  tool("hubs_get", "Gets information about the specified hub.", "Hubs_Get", hubScopeSchema, (c, i) => c.getHub(i)),
  tool("hubs_update", "Updates a Hub.", "Hubs_Update", hubScopeSchema.extend({ body: body("Parameters supplied to the Update Hub operation.") }), (c, i) => c.updateHub(i, i.body)),
  tool("hubs_create_or_update", "Creates a hub, or updates an existing hub.", "Hubs_CreateOrUpdate", hubScopeSchema.extend({ body: body("Parameters supplied to the CreateOrUpdate Hub operation.") }), (c, i) => c.createOrUpdateHub(i, i.body)),
  tool("authorization_policies_list_by_hub", "Gets all the authorization policies in a specified hub.", "AuthorizationPolicies_ListByHub", hubScopeSchema, (c, i) => c.listAuthorizationPolicies(i)),
  tool("authorization_policies_get", "Gets an authorization policy in the hub.", "AuthorizationPolicies_Get", hubScopeSchema.extend({ authorizationPolicyName }), (c, i) => c.getAuthorizationPolicy(i)),
  tool("authorization_policies_create_or_update", "Creates an authorization policy or updates an existing authorization policy.", "AuthorizationPolicies_CreateOrUpdate", hubScopeSchema.extend({ authorizationPolicyName, body: body("Parameters supplied to the CreateOrUpdate authorization policy operation.") }), (c, i) => c.createOrUpdateAuthorizationPolicy(i, i.body)),
  tool("authorization_policies_regenerate_primary_key", "Regenerates the primary policy key of the specified authorization policy.", "AuthorizationPolicies_RegeneratePrimaryKey", hubScopeSchema.extend({ authorizationPolicyName }), (c, i) => c.regeneratePrimaryKey(i)),
  tool("authorization_policies_regenerate_secondary_key", "Regenerates the secondary policy key of the specified authorization policy.", "AuthorizationPolicies_RegenerateSecondaryKey", hubScopeSchema.extend({ authorizationPolicyName }), (c, i) => c.regenerateSecondaryKey(i)),
  tool("connectors_list_by_hub", "Gets all the connectors in the specified hub.", "Connectors_ListByHub", hubScopeSchema, (c, i) => c.listConnectors(i)),
  tool("connectors_delete", "Deletes a connector in the hub.", "Connectors_Delete", hubScopeSchema.extend({ connectorName }), (c, i) => c.deleteConnector(i)),
  tool("connectors_get", "Gets a connector in the hub.", "Connectors_Get", hubScopeSchema.extend({ connectorName }), (c, i) => c.getConnector(i)),
  tool("connectors_create_or_update", "Creates a connector or updates an existing connector in the hub.", "Connectors_CreateOrUpdate", hubScopeSchema.extend({ connectorName, body: body("Parameters supplied to the CreateOrUpdate Connector operation.") }), (c, i) => c.createOrUpdateConnector(i, i.body)),
  tool("connector_mappings_list_by_connector", "Gets all the connector mappings in the specified connector.", "ConnectorMappings_ListByConnector", hubScopeSchema.extend({ connectorName }), (c, i) => c.listConnectorMappings(i)),
  tool("connector_mappings_delete", "Deletes a connector mapping in the connector.", "ConnectorMappings_Delete", hubScopeSchema.extend({ connectorName, mappingName }), (c, i) => c.deleteConnectorMapping(i)),
  tool("connector_mappings_get", "Gets a connector mapping in the connector.", "ConnectorMappings_Get", hubScopeSchema.extend({ connectorName, mappingName }), (c, i) => c.getConnectorMapping(i)),
  tool("connector_mappings_create_or_update", "Creates a connector mapping or updates an existing connector mapping in the connector.", "ConnectorMappings_CreateOrUpdate", hubScopeSchema.extend({ connectorName, mappingName, body: body("Parameters supplied to the CreateOrUpdate Connector Mapping operation.") }), (c, i) => c.createOrUpdateConnectorMapping(i, i.body)),
  tool("images_get_upload_url_for_data", "Gets data image upload URL.", "Images_GetUploadUrlForData", hubScopeSchema.extend({ body: body("Parameters supplied to the GetUploadUrlForData operation.") }), (c, i) => c.getUploadUrlForData(i, i.body)),
  tool("images_get_upload_url_for_entity_type", "Gets entity type (profile or interaction) image upload URL.", "Images_GetUploadUrlForEntityType", hubScopeSchema.extend({ body: body("Parameters supplied to the GetUploadUrlForEntityType operation.") }), (c, i) => c.getUploadUrlForEntityType(i, i.body)),
  tool("interactions_list_by_hub", "Gets all interactions in the hub.", "Interactions_ListByHub", hubScopeSchema.extend({ localeCode }).strict(), (c, i) => c.listInteractions(i, { localeCode: i.localeCode })),
  tool("interactions_get", "Gets information about the specified interaction.", "Interactions_Get", hubScopeSchema.extend({ interactionName, localeCode }).strict(), (c, i) => c.getInteraction(i, { localeCode: i.localeCode })),
  tool("interactions_create_or_update", "Creates an interaction or updates an existing interaction within a hub.", "Interactions_CreateOrUpdate", hubScopeSchema.extend({ interactionName, body: body("Parameters supplied to the CreateOrUpdate Interaction operation.") }), (c, i) => c.createOrUpdateInteraction(i, i.body)),
  tool("interactions_suggest_relationship_links", "Suggests relationships to create relationship links.", "Interactions_SuggestRelationshipLinks", hubScopeSchema.extend({ interactionName }), (c, i) => c.suggestRelationshipLinks(i)),
  tool("kpi_list_by_hub", "Gets all the KPIs in the specified hub.", "Kpi_ListByHub", hubScopeSchema, (c, i) => c.listKpis(i)),
  tool("kpi_delete", "Deletes a KPI in the hub.", "Kpi_Delete", hubScopeSchema.extend({ kpiName }), (c, i) => c.deleteKpi(i)),
  tool("kpi_get", "Gets a KPI in the hub.", "Kpi_Get", hubScopeSchema.extend({ kpiName }), (c, i) => c.getKpi(i)),
  tool("kpi_create_or_update", "Creates a KPI or updates an existing KPI in the hub.", "Kpi_CreateOrUpdate", hubScopeSchema.extend({ kpiName, body: body("Parameters supplied to the create/update KPI operation.") }), (c, i) => c.createOrUpdateKpi(i, i.body)),
  tool("kpi_reprocess", "Reprocesses the Kpi values of the specified KPI.", "Kpi_Reprocess", hubScopeSchema.extend({ kpiName }), (c, i) => c.reprocessKpi(i)),
  tool("links_list_by_hub", "Gets all the links in the specified hub.", "Links_ListByHub", hubScopeSchema, (c, i) => c.listLinks(i)),
  tool("links_delete", "Deletes a link in the hub.", "Links_Delete", hubScopeSchema.extend({ linkName }), (c, i) => c.deleteLink(i)),
  tool("links_get", "Gets a link in the hub.", "Links_Get", hubScopeSchema.extend({ linkName }), (c, i) => c.getLink(i)),
  tool("links_create_or_update", "Creates a link or updates an existing link in the hub.", "Links_CreateOrUpdate", hubScopeSchema.extend({ linkName, body: body("Parameters supplied to the CreateOrUpdate Link operation.") }), (c, i) => c.createOrUpdateLink(i, i.body)),
  tool("profiles_list_by_hub", "Gets all profile in the hub.", "Profiles_ListByHub", hubScopeSchema.extend({ localeCode }).strict(), (c, i) => c.listProfiles(i, { localeCode: i.localeCode })),
  tool("profiles_delete", "Deletes a profile within a hub.", "Profiles_Delete", hubScopeSchema.extend({ profileName, localeCode }).strict(), (c, i) => c.deleteProfile(i, { localeCode: i.localeCode })),
  tool("profiles_get", "Gets information about the specified profile.", "Profiles_Get", hubScopeSchema.extend({ profileName, localeCode }).strict(), (c, i) => c.getProfile(i, { localeCode: i.localeCode })),
  tool("profiles_create_or_update", "Creates a profile within a Hub, or updates an existing profile.", "Profiles_CreateOrUpdate", hubScopeSchema.extend({ profileName, body: body("Parameters supplied to the create/update Profile type operation.") }), (c, i) => c.createOrUpdateProfile(i, i.body)),
  tool("profiles_get_enriching_kpis", "Gets the KPIs that enrich the profile Type identified by the supplied name.", "Profiles_GetEnrichingKpis", hubScopeSchema.extend({ profileName }), (c, i) => c.getEnrichingKpis(i)),
  tool("relationship_links_list_by_hub", "Gets all relationship links in the hub.", "RelationshipLinks_ListByHub", hubScopeSchema, (c, i) => c.listRelationshipLinks(i)),
  tool("relationship_links_delete", "Deletes a relationship link within a hub.", "RelationshipLinks_Delete", hubScopeSchema.extend({ relationshipLinkName }), (c, i) => c.deleteRelationshipLink(i)),
  tool("relationship_links_get", "Gets information about the specified relationship Link.", "RelationshipLinks_Get", hubScopeSchema.extend({ relationshipLinkName }), (c, i) => c.getRelationshipLink(i)),
  tool("relationship_links_create_or_update", "Creates a relationship link or updates an existing relationship link within a hub.", "RelationshipLinks_CreateOrUpdate", hubScopeSchema.extend({ relationshipLinkName, body: body("Parameters supplied to the CreateOrUpdate relationship link operation.") }), (c, i) => c.createOrUpdateRelationshipLink(i, i.body)),
  tool("relationships_list_by_hub", "Gets all relationships in the hub.", "Relationships_ListByHub", hubScopeSchema, (c, i) => c.listRelationships(i)),
  tool("relationships_delete", "Deletes a relationship within a hub.", "Relationships_Delete", hubScopeSchema.extend({ relationshipName }), (c, i) => c.deleteRelationship(i)),
  tool("relationships_get", "Gets information about the specified relationship.", "Relationships_Get", hubScopeSchema.extend({ relationshipName }), (c, i) => c.getRelationship(i)),
  tool("relationships_create_or_update", "Creates a relationship or updates an existing relationship within a hub.", "Relationships_CreateOrUpdate", hubScopeSchema.extend({ relationshipName, body: body("Parameters supplied to the CreateOrUpdate Relationship operation.") }), (c, i) => c.createOrUpdateRelationship(i, i.body)),
  tool("role_assignments_list_by_hub", "Gets all the role assignments for the specified hub.", "RoleAssignments_ListByHub", hubScopeSchema, (c, i) => c.listRoleAssignments(i)),
  tool("role_assignments_delete", "Deletes the role assignment in the hub.", "RoleAssignments_Delete", hubScopeSchema.extend({ assignmentName }), (c, i) => c.deleteRoleAssignment(i)),
  tool("role_assignments_get", "Gets the role assignment in the hub.", "RoleAssignments_Get", hubScopeSchema.extend({ assignmentName }), (c, i) => c.getRoleAssignment(i)),
  tool("role_assignments_create_or_update", "Creates or updates a role assignment in the hub.", "RoleAssignments_CreateOrUpdate", hubScopeSchema.extend({ assignmentName, body: body("Parameters supplied to the CreateOrUpdate RoleAssignment operation.") }), (c, i) => c.createOrUpdateRoleAssignment(i, i.body)),
  tool("roles_list_by_hub", "Gets all the roles for the hub.", "Roles_ListByHub", hubScopeSchema, (c, i) => c.listRoles(i)),
  tool("views_list_by_hub", "Gets all available views for given user in the specified hub.", "Views_ListByHub", hubScopeSchema.extend({ userId }), (c, i) => c.listViews(i)),
  tool("views_delete", "Deletes a view in the specified hub.", "Views_Delete", hubScopeSchema.extend({ viewName, userId }), (c, i) => c.deleteView(i)),
  tool("views_get", "Gets a view in the hub.", "Views_Get", hubScopeSchema.extend({ viewName, userId }), (c, i) => c.getView(i)),
  tool("views_create_or_update", "Creates a view or updates an existing view in the hub.", "Views_CreateOrUpdate", hubScopeSchema.extend({ viewName, body: body("Parameters supplied to the CreateOrUpdate View operation.") }), (c, i) => c.createOrUpdateView(i, i.body)),
  tool("widget_types_list_by_hub", "Gets all available widget types in the specified hub.", "WidgetTypes_ListByHub", hubScopeSchema, (c, i) => c.listWidgetTypes(i)),
  tool("widget_types_get", "Gets a widget type in the specified hub.", "WidgetTypes_Get", hubScopeSchema.extend({ widgetTypeName }), (c, i) => c.getWidgetType(i)),
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: Client): readonly McpTool[] {
  return buildToolCatalogue(DEFINITIONS, client);
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: Client): McpServer {
  return buildMcpServer({ name: SERVER_NAME, version: SERVER_VERSION, tools: createMcpTools(client) });
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CustomerInsightsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CustomerInsightsClient());
