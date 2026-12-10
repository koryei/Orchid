/**
 * Zero-dependency TypeScript SDK for the Azure Customer Insights management API
 * (`apisguru-apis-azure.com-customer-insights-2017-01-01-swagger`).
 *
 * Uses only Web Standards: `fetch`, `URL`, `Headers` and `AbortController`.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

function ep(method: string, path: string, operationId: string): EndpointSpec {
  return { method, path, operationId };
}

const HUB_NAME = "{hubName}";
const HUB_BASE = `/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs`;

/** 100% of the operations defined in the Customer Insights OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = [
  ep("GET", "/providers/Microsoft.CustomerInsights/operations", "Operations_List"),
  ep("GET", "/subscriptions/{subscriptionId}/providers/Microsoft.CustomerInsights/hubs", "Hubs_List"),
  ep(
    "GET",
    "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs",
    "Hubs_ListByResourceGroup"
  ),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}`, "Hubs_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}`, "Hubs_Get"),
  ep("PATCH", `${HUB_BASE}/${HUB_NAME}`, "Hubs_Update"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}`, "Hubs_CreateOrUpdate"),
  ep(
    "GET",
    `${HUB_BASE}/${HUB_NAME}/authorizationPolicies`,
    "AuthorizationPolicies_ListByHub"
  ),
  ep(
    "GET",
    `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}`,
    "AuthorizationPolicies_Get"
  ),
  ep(
    "PUT",
    `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}`,
    "AuthorizationPolicies_CreateOrUpdate"
  ),
  ep(
    "POST",
    `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}/regeneratePrimaryKey`,
    "AuthorizationPolicies_RegeneratePrimaryKey"
  ),
  ep(
    "POST",
    `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}/regenerateSecondaryKey`,
    "AuthorizationPolicies_RegenerateSecondaryKey"
  ),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/connectors`, "Connectors_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, "Connectors_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, "Connectors_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, "Connectors_CreateOrUpdate"),
  ep(
    "GET",
    `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings`,
    "ConnectorMappings_ListByConnector"
  ),
  ep(
    "DELETE",
    `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`,
    "ConnectorMappings_Delete"
  ),
  ep(
    "GET",
    `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`,
    "ConnectorMappings_Get"
  ),
  ep(
    "PUT",
    `${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`,
    "ConnectorMappings_CreateOrUpdate"
  ),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/images/getDataImageUploadUrl`, "Images_GetUploadUrlForData"),
  ep(
    "POST",
    `${HUB_BASE}/${HUB_NAME}/images/getEntityTypeImageUploadUrl`,
    "Images_GetUploadUrlForEntityType"
  ),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/interactions`, "Interactions_ListByHub"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}`, "Interactions_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}`, "Interactions_CreateOrUpdate"),
  ep(
    "POST",
    `${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}/suggestRelationshipLinks`,
    "Interactions_SuggestRelationshipLinks"
  ),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/kpi`, "Kpi_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, "Kpi_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, "Kpi_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, "Kpi_CreateOrUpdate"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}/reprocess`, "Kpi_Reprocess"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/links`, "Links_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/links/{linkName}`, "Links_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/links/{linkName}`, "Links_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/links/{linkName}`, "Links_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/profiles`, "Profiles_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, "Profiles_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, "Profiles_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, "Profiles_CreateOrUpdate"),
  ep("POST", `${HUB_BASE}/${HUB_NAME}/profiles/{profileName}/getEnrichingKpis`, "Profiles_GetEnrichingKpis"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/relationshipLinks`, "RelationshipLinks_ListByHub"),
  ep(
    "DELETE",
    `${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`,
    "RelationshipLinks_Delete"
  ),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`, "RelationshipLinks_Get"),
  ep(
    "PUT",
    `${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`,
    "RelationshipLinks_CreateOrUpdate"
  ),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/relationships`, "Relationships_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, "Relationships_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, "Relationships_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, "Relationships_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/roleAssignments`, "RoleAssignments_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, "RoleAssignments_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, "RoleAssignments_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, "RoleAssignments_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/roles`, "Roles_ListByHub"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/views`, "Views_ListByHub"),
  ep("DELETE", `${HUB_BASE}/${HUB_NAME}/views/{viewName}`, "Views_Delete"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/views/{viewName}`, "Views_Get"),
  ep("PUT", `${HUB_BASE}/${HUB_NAME}/views/{viewName}`, "Views_CreateOrUpdate"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/widgetTypes`, "WidgetTypes_ListByHub"),
  ep("GET", `${HUB_BASE}/${HUB_NAME}/widgetTypes/{widgetTypeName}`, "WidgetTypes_Get"),
];

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>;

/** Value accepted as a query-string parameter. */
export type QueryValue = string | number | boolean | null | undefined;

/** Localized string map used by many Customer Insights resources. */
export type LocalizedString = Readonly<Record<string, string>>;

/** Common properties of an Azure resource. */
export interface Resource {
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Hub billing information. */
export interface HubBillingInfoFormat {
  readonly maxUnits?: number;
  readonly minUnits?: number;
  readonly skuName?: string;
}

/** Properties of a hub. */
export interface HubPropertiesFormat {
  readonly apiEndpoint?: string;
  readonly hubBillingInfo?: HubBillingInfoFormat;
  readonly provisioningState?: string;
  readonly tenantFeatures?: number;
  readonly webEndpoint?: string;
}

/** Hub resource. */
export interface Hub extends Resource {
  readonly properties?: HubPropertiesFormat;
}

/** Response of a list hub operation. */
export interface HubListResult {
  readonly nextLink?: string;
  readonly value?: readonly Hub[];
}

/** A Customer Insights REST API operation. */
export interface Operation {
  readonly display?: {
    readonly operation?: string;
    readonly provider?: string;
    readonly resource?: string;
  };
  readonly name?: string;
}

/** Result of the request to list Customer Insights operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Operation[];
}

/** Supported permission types. */
export type PermissionTypes = "Read" | "Write" | "Manage";

/** The authorization policy. */
export interface AuthorizationPolicy {
  readonly permissions: readonly PermissionTypes[];
  readonly policyName?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
}

/** The authorization policy resource format. */
export interface AuthorizationPolicyResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: AuthorizationPolicy;
  readonly type?: string;
}

/** The response of the list authorization policy operation. */
export interface AuthorizationPolicyListResult {
  readonly nextLink?: string;
  readonly value?: readonly AuthorizationPolicyResourceFormat[];
}

/** Type of connector. */
export type ConnectorType = "None" | "CRM" | "AzureBlob" | "Salesforce" | "ExchangeOnline" | "Outbound";

/** Properties of a connector. */
export interface Connector {
  readonly connectorId?: number;
  readonly connectorName?: string;
  readonly connectorProperties: Readonly<Record<string, unknown>>;
  readonly connectorType: ConnectorType;
  readonly created?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly isInternal?: boolean;
  readonly lastModified?: string;
  readonly state?: string;
  readonly tenantId?: string;
}

/** The connector resource format. */
export interface ConnectorResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: Connector;
  readonly type?: string;
}

/** The response of the list connector operation. */
export interface ConnectorListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConnectorResourceFormat[];
}

/** Connector mapping availability. */
export interface ConnectorMappingAvailability {
  readonly frequency?: "Minute" | "Hour" | "Day" | "Week" | "Month";
  readonly interval: number;
}

/** The complete operation of a connector mapping. */
export interface ConnectorMappingCompleteOperation {
  readonly completionOperationType?: "DoNothing" | "DeleteFile" | "MoveFile";
  readonly destinationFolder?: string;
}

/** The error management of a connector mapping. */
export interface ConnectorMappingErrorManagement {
  readonly errorLimit?: number;
  readonly errorManagementType: "RejectAndContinue" | "StopImport" | "RejectUntilLimit";
}

/** Connector mapping format. */
export interface ConnectorMappingFormat {
  readonly acceptLanguage?: string;
  readonly arraySeparator?: string;
  readonly columnDelimiter?: string;
  readonly formatType: "TextFormat";
  readonly quoteCharacter?: string;
  readonly quoteEscapeCharacter?: string;
}

/** Connector mapping structure. */
export interface ConnectorMappingStructure {
  readonly columnName: string;
  readonly customFormatSpecifier?: string;
  readonly isEncrypted?: boolean;
  readonly propertyName: string;
}

/** The connector mapping properties. */
export interface ConnectorMappingProperties {
  readonly availability: ConnectorMappingAvailability;
  readonly completeOperation: ConnectorMappingCompleteOperation;
  readonly errorManagement: ConnectorMappingErrorManagement;
  readonly fileFilter?: string;
  readonly folderPath?: string;
  readonly format: ConnectorMappingFormat;
  readonly hasHeader?: boolean;
  readonly structure: readonly ConnectorMappingStructure[];
}

/** The connector mapping definition. */
export interface ConnectorMapping {
  readonly connectorMappingName?: string;
  readonly connectorName?: string;
  readonly connectorType?: ConnectorType;
  readonly created?: string;
  readonly dataFormatId?: string;
  readonly description?: string;
  readonly displayName?: string;
  readonly entityType: "None" | "Profile" | "Interaction" | "Relationship";
  readonly entityTypeName: string;
  readonly lastModified?: string;
  readonly mappingProperties: ConnectorMappingProperties;
  readonly nextRunTime?: string;
  readonly runId?: string;
  readonly state?: string;
  readonly tenantId?: string;
}

/** The connector mapping resource format. */
export interface ConnectorMappingResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ConnectorMapping;
  readonly type?: string;
}

/** The response of the list connector mapping operation. */
export interface ConnectorMappingListResult {
  readonly nextLink?: string;
  readonly value?: readonly ConnectorMappingResourceFormat[];
}

/** Input type for getting an image upload URL. */
export interface GetImageUploadUrlInput {
  readonly entityType?: string;
  readonly entityTypeName?: string;
  readonly relativePath?: string;
}

/** The image definition. */
export interface ImageDefinition {
  readonly contentUrl?: string;
  readonly imageExists?: boolean;
  readonly relativePath?: string;
}

/** Provisioning state. */
export type ProvisioningState =
  | "Provisioning"
  | "Succeeded"
  | "Expiring"
  | "Deleting"
  | "HumanIntervention"
  | "Failed";

/** Property definition. */
export interface PropertyDefinition {
  readonly arrayValueSeparator?: string;
  readonly dataSourcePrecedenceRules?: readonly DataSourcePrecedence[];
  readonly enumValidValues?: readonly ProfileEnumValidValuesFormat[];
  readonly fieldName: string;
  readonly fieldType: string;
  readonly isArray?: boolean;
  readonly isAvailableInGraph?: boolean;
  readonly isEnum?: boolean;
  readonly isFlagEnum?: boolean;
  readonly isImage?: boolean;
  readonly isLocalizedString?: boolean;
  readonly isName?: boolean;
  readonly isRequired?: boolean;
  readonly maxLength?: number;
  readonly propertyId?: string;
  readonly schemaItemPropLink?: string;
}

/** Valid enum values in case of an enum property. */
export interface ProfileEnumValidValuesFormat {
  readonly localizedValueNames?: LocalizedString;
  readonly value?: number;
}

/** Data source definition. */
export interface DataSource {
  readonly dataSourceReferenceId?: string;
  readonly dataSourceType?: "Connector" | "LinkInteraction" | "SystemDefault";
  readonly id?: number;
  readonly name?: string;
  readonly status?: "None" | "Active" | "Deleted";
}

/** Data source precedence. */
export interface DataSourcePrecedence {
  readonly dataSource?: DataSource;
  readonly precedence?: number;
}

/** The metadata definition base. */
export interface MetadataDefinitionBase {
  readonly attributes?: Readonly<Record<string, readonly string[]>>;
  readonly description?: LocalizedString;
  readonly displayName?: LocalizedString;
  readonly largeImage?: string;
  readonly localizedAttributes?: Readonly<Record<string, LocalizedString>>;
  readonly mediumImage?: string;
  readonly smallImage?: string;
}

/** Describes an entity. */
export interface EntityTypeDefinition extends MetadataDefinitionBase {
  readonly apiEntitySetName?: string;
  readonly entityType?: "None" | "Profile" | "Interaction" | "Relationship";
  readonly fields?: readonly PropertyDefinition[];
  readonly instancesCount?: number;
  readonly lastChangedUtc?: string;
  readonly provisioningState?: ProvisioningState;
  readonly schemaItemTypeLink?: string;
  readonly tenantId?: string;
  readonly timestampFieldName?: string;
  readonly typeName?: string;
}

/** A profile that participates in an interaction. */
export interface Participant {
  readonly description?: LocalizedString;
  readonly displayName?: LocalizedString;
  readonly participantName: string;
  readonly participantPropertyReferences: readonly ParticipantPropertyReference[];
  readonly profileTypeName: string;
  readonly role?: string;
}

/** The participant property reference. */
export interface ParticipantPropertyReference {
  readonly interactionPropertyName: string;
  readonly profilePropertyName: string;
}

/** The interaction type definition. */
export interface InteractionTypeDefinition extends EntityTypeDefinition {
  readonly dataSourcePrecedenceRules?: readonly DataSourcePrecedence[];
  readonly defaultDataSource?: DataSource;
  readonly idPropertyNames?: readonly string[];
  readonly isActivity?: boolean;
  readonly participantProfiles?: readonly Participant[];
  readonly primaryParticipantProfilePropertyName?: string;
}

/** The interaction resource format. */
export interface InteractionResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: InteractionTypeDefinition;
  readonly type?: string;
}

/** The response of the list interaction operation. */
export interface InteractionListResult {
  readonly nextLink?: string;
  readonly value?: readonly InteractionResourceFormat[];
}

/** The suggested relationship lookup definition. */
export interface RelationshipsLookup {
  readonly existingRelationshipName?: string;
  readonly profileName?: string;
  readonly profilePropertyReferences?: readonly ParticipantPropertyReference[];
  readonly relatedProfileName?: string;
  readonly relatedProfilePropertyReferences?: readonly ParticipantPropertyReference[];
}

/** The response of the suggest relationship links operation. */
export interface SuggestRelationshipLinksResponse {
  readonly interactionName?: string;
  readonly suggestedRelationships?: readonly RelationshipsLookup[];
}

/** The KPI alias. */
export interface KpiAlias {
  readonly aliasName: string;
  readonly expression: string;
}

/** The KPI extract. */
export interface KpiExtract {
  readonly expression: string;
  readonly extractName: string;
}

/** The KPI GroupBy field metadata. */
export interface KpiGroupByMetadata {
  readonly displayName?: LocalizedString;
  readonly fieldName?: string;
  readonly fieldType?: string;
}

/** The KPI participant profile metadata. */
export interface KpiParticipantProfilesMetadata {
  readonly typeName: string;
}

/** Defines the KPI threshold limits. */
export interface KpiThresholds {
  readonly increasingKpi: boolean;
  readonly lowerLimit: number;
  readonly upperLimit: number;
}

/** The KPI definition. */
export interface KpiDefinition {
  readonly aliases?: readonly KpiAlias[];
  readonly calculationWindow: "Lifetime" | "Hour" | "Day" | "Week" | "Month";
  readonly calculationWindowFieldName?: string;
  readonly description?: LocalizedString;
  readonly displayName?: LocalizedString;
  readonly entityType: "None" | "Profile" | "Interaction" | "Relationship";
  readonly entityTypeName: string;
  readonly expression: string;
  readonly extracts?: readonly KpiExtract[];
  readonly filter?: string;
  readonly function: "Sum" | "Avg" | "Min" | "Max" | "Last" | "Count" | "None" | "CountDistinct";
  readonly groupBy?: readonly string[];
  readonly groupByMetadata?: readonly KpiGroupByMetadata[];
  readonly kpiName?: string;
  readonly participantProfilesMetadata?: readonly KpiParticipantProfilesMetadata[];
  readonly provisioningState?: ProvisioningState;
  readonly tenantId?: string;
  readonly thresHolds?: KpiThresholds;
  readonly unit?: string;
}

/** The KPI resource format. */
export interface KpiResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: KpiDefinition;
  readonly type?: string;
}

/** The response of the list KPI operation. */
export interface KpiListResult {
  readonly nextLink?: string;
  readonly value?: readonly KpiResourceFormat[];
}

/** Metadata for a link's property mapping. */
export interface TypePropertiesMapping {
  readonly interactionTypePropertyName: string;
  readonly isProfileTypeId?: boolean;
  readonly linkType?: "UpdateAlways" | "CopyIfNull";
  readonly profileTypePropertyName: string;
}

/** The definition of a link. */
export interface LinkDefinition {
  readonly description?: LocalizedString;
  readonly displayName?: LocalizedString;
  readonly linkName?: string;
  readonly mappings?: readonly TypePropertiesMapping[];
  readonly operationType?: "Upsert" | "Delete";
  readonly participantPropertyReferences: readonly ParticipantPropertyReference[];
  readonly provisioningState?: ProvisioningState;
  readonly referenceOnly?: boolean;
  readonly sourceInteractionType: string;
  readonly targetProfileType: string;
  readonly tenantId?: string;
}

/** The link resource format. */
export interface LinkResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: LinkDefinition;
  readonly type?: string;
}

/** The response of the list link operation. */
export interface LinkListResult {
  readonly nextLink?: string;
  readonly value?: readonly LinkResourceFormat[];
}

/** Strong ID definition. */
export interface StrongId {
  readonly description?: LocalizedString;
  readonly displayName?: LocalizedString;
  readonly keyPropertyNames: readonly string[];
  readonly strongIdName: string;
}

/** The profile type definition. */
export interface ProfileTypeDefinition extends EntityTypeDefinition {
  readonly strongIds?: readonly StrongId[];
}

/** The profile resource format. */
export interface ProfileResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: ProfileTypeDefinition;
  readonly type?: string;
}

/** The response of the list profile operation. */
export interface ProfileListResult {
  readonly nextLink?: string;
  readonly value?: readonly ProfileResourceFormat[];
}

/** The definition of a relationship. */
export interface RelationshipDefinition {
  readonly cardinality?: "OneToOne" | "OneToMany" | "ManyToMany";
  readonly description?: LocalizedString;
  readonly displayName?: LocalizedString;
  readonly expiryDateTimeUtc?: string;
  readonly fields?: readonly PropertyDefinition[];
  readonly lookupMappings?: readonly RelationshipTypeMapping[];
  readonly profileType: string;
  readonly provisioningState?: ProvisioningState;
  readonly relatedProfileType: string;
  readonly relationshipGuidId?: string;
  readonly relationshipName?: string;
  readonly tenantId?: string;
}

/** Map a field of a profile to its corresponding strong ID in the related profile. */
export interface RelationshipTypeFieldMapping {
  readonly profileFieldName: string;
  readonly relatedProfileKeyProperty: string;
}

/** Maps fields in a profile to their corresponding strong IDs in the related profile. */
export interface RelationshipTypeMapping {
  readonly fieldMappings: readonly RelationshipTypeFieldMapping[];
}

/** The relationship resource format. */
export interface RelationshipResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RelationshipDefinition;
  readonly type?: string;
}

/** The response of the list relationship operation. */
export interface RelationshipListResult {
  readonly nextLink?: string;
  readonly value?: readonly RelationshipResourceFormat[];
}

/** The fields mapping for relationships. */
export interface RelationshipLinkFieldMapping {
  readonly interactionFieldName: string;
  readonly linkType?: "UpdateAlways" | "CopyIfNull";
  readonly relationshipFieldName: string;
}

/** The definition of a relationship link. */
export interface RelationshipLinkDefinition {
  readonly description?: LocalizedString;
  readonly displayName?: LocalizedString;
  readonly interactionType: string;
  readonly linkName?: string;
  readonly mappings?: readonly RelationshipLinkFieldMapping[];
  readonly profilePropertyReferences: readonly ParticipantPropertyReference[];
  readonly provisioningState?: ProvisioningState;
  readonly relatedProfilePropertyReferences: readonly ParticipantPropertyReference[];
  readonly relationshipGuidId?: string;
  readonly relationshipName: string;
  readonly tenantId?: string;
}

/** The relationship link resource format. */
export interface RelationshipLinkResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RelationshipLinkDefinition;
  readonly type?: string;
}

/** The response of the list relationship link operation. */
export interface RelationshipLinkListResult {
  readonly nextLink?: string;
  readonly value?: readonly RelationshipLinkResourceFormat[];
}

/** The principal assignment. */
export interface AssignmentPrincipal {
  readonly principalId: string;
  readonly principalMetadata?: Readonly<Record<string, string>>;
  readonly principalType: string;
}

/** The resource set description. */
export interface ResourceSetDescription {
  readonly elements?: readonly string[];
  readonly exceptions?: readonly string[];
}

/** The role assignment definition. */
export interface RoleAssignment {
  readonly assignmentName?: string;
  readonly conflationPolicies?: ResourceSetDescription;
  readonly connectors?: ResourceSetDescription;
  readonly description?: LocalizedString;
  readonly displayName?: LocalizedString;
  readonly interactions?: ResourceSetDescription;
  readonly kpis?: ResourceSetDescription;
  readonly links?: ResourceSetDescription;
  readonly principals: readonly AssignmentPrincipal[];
  readonly profiles?: ResourceSetDescription;
  readonly provisioningState?: ProvisioningState;
  readonly relationshipLinks?: ResourceSetDescription;
  readonly relationships?: ResourceSetDescription;
  readonly role: "Admin" | "Reader" | "ManageAdmin" | "ManageReader" | "DataAdmin" | "DataReader";
  readonly roleAssignments?: ResourceSetDescription;
  readonly sasPolicies?: ResourceSetDescription;
  readonly segments?: ResourceSetDescription;
  readonly tenantId?: string;
  readonly views?: ResourceSetDescription;
  readonly widgetTypes?: ResourceSetDescription;
}

/** The role assignment resource format. */
export interface RoleAssignmentResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: RoleAssignment;
  readonly type?: string;
}

/** The response of the list role assignment operation. */
export interface RoleAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly RoleAssignmentResourceFormat[];
}

/** The role definition. */
export interface Role {
  readonly description?: string;
  readonly roleName?: string;
}

/** The role resource format. */
export interface RoleResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: Role;
  readonly type?: string;
}

/** The response of the list role operation. */
export interface RoleListResult {
  readonly nextLink?: string;
  readonly value?: readonly RoleResourceFormat[];
}

/** The view in the Customer 360 web application. */
export interface View {
  readonly changed?: string;
  readonly created?: string;
  readonly definition: string;
  readonly displayName?: LocalizedString;
  readonly tenantId?: string;
  readonly userId?: string;
  readonly viewName?: string;
}

/** The view resource format. */
export interface ViewResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: View;
  readonly type?: string;
}

/** The response of the list view operation. */
export interface ViewListResult {
  readonly nextLink?: string;
  readonly value?: readonly ViewResourceFormat[];
}

/** Definition of a widget type. */
export interface WidgetType {
  readonly changed?: string;
  readonly created?: string;
  readonly definition: string;
  readonly description?: string;
  readonly displayName?: LocalizedString;
  readonly imageUrl?: string;
  readonly tenantId?: string;
  readonly widgetTypeName?: string;
  readonly widgetVersion?: string;
}

/** The widget type resource format. */
export interface WidgetTypeResourceFormat {
  readonly id?: string;
  readonly name?: string;
  readonly properties?: WidgetType;
  readonly type?: string;
}

/** The response of the list widget type operation. */
export interface WidgetTypeListResult {
  readonly nextLink?: string;
  readonly value?: readonly WidgetTypeResourceFormat[];
}

/** Constructor options for {@link CustomerInsightsClient}. */
export interface ClientOptions {
  /** API root, defaults to the first server of the OpenAPI document. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-01-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Extra headers merged into every request. */
  headers?: Record<string, string>;
  /** Per-attempt timeout in milliseconds (default 15000). */
  timeoutMs?: number;
  /** Retries for 429/502/503/504 and network failures (default 2). */
  maxRetries?: number;
  /** Base backoff delay in milliseconds (default 50). */
  baseDelayMs?: number;
  /** Injectable fetch implementation (default `globalThis.fetch`). */
  fetch?: FetchLike;
}

/** Per-call options. */
export interface RequestOptions {
  readonly signal?: AbortSignal;
}

/** Error thrown for non-2xx responses or malformed payloads. */
export class ApiError extends Error {
  readonly status: number;
  readonly body: unknown;

  constructor(message: string, status: number, body: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
}

const DEFAULT_BASE_URL = "https://management.azure.com";
const DEFAULT_API_VERSION = "2017-01-01";
const RETRYABLE_STATUS: ReadonlySet<number> = new Set([429, 502, 503, 504]);

/** Raw response returned by the internal transport. */
interface RawResult {
  readonly status: number;
  readonly headers: Headers;
  readonly data: unknown;
}

/** Extra request settings used by the internal transport. */
interface SendOptions {
  readonly query?: Record<string, QueryValue>;
  readonly body?: unknown;
  readonly signal?: AbortSignal;
}

/** Path parameters shared by every hub-scoped operation. */
export interface HubParams {
  readonly resourceGroupName: string;
  readonly hubName: string;
  readonly subscriptionId: string;
}

function sanitizeHeaderValue(value: string): string {
  if (/[\r\n]/.test(value)) {
    throw new Error("Invalid CRLF sequence in header value");
  }
  return value;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function encodeSegment(key: string, value: string): string {
  if (value === "." || value === "..") {
    throw new Error("Path traversal segment rejected");
  }
  const encoded = encodeURIComponent(value);
  if (encoded.length === 0) {
    throw new Error(`Missing path parameter: ${key}`);
  }
  return encoded;
}

function fillPath(template: string, params: Readonly<Record<string, string | undefined>>): string {
  const filled = template.replace(/\{([^}]+)\}/g, (_match, rawKey: string) => {
    const key = rawKey.trim();
    const value = params[key];
    if (value === undefined || value.length === 0) {
      throw new Error(`Missing path parameter: ${key}`);
    }
    return encodeSegment(key, value);
  });
  return filled.replace(/\/{2,}/g, "/");
}

function parseBody(text: string, ok: boolean): unknown {
  if (text.length === 0) {
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch {
    if (ok) {
      throw new ApiError("Malformed JSON response", 200, text);
    }
    return text;
  }
}

/**
 * Typed client for the Azure Customer Insights management API.
 *
 * @example
 * const client = new CustomerInsightsClient({ token: process.env.AZURE_TOKEN });
 * const hubs = await client.listHubsByResourceGroup("my-rg", subscriptionId);
 */
export class CustomerInsightsClient {
  readonly baseUrl: string;
  readonly apiVersion: string;
  private readonly token: string | undefined;
  private readonly headers: Readonly<Record<string, string>>;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly baseDelayMs: number;
  private readonly fetchFn: FetchLike;

  constructor(options: ClientOptions = {}) {
    this.baseUrl = options.baseUrl ?? DEFAULT_BASE_URL;
    this.apiVersion = options.apiVersion ?? DEFAULT_API_VERSION;
    this.token = options.token;
    this.headers = options.headers ?? {};
    this.timeoutMs = options.timeoutMs ?? 15_000;
    this.maxRetries = options.maxRetries ?? 2;
    this.baseDelayMs = options.baseDelayMs ?? 50;
    this.fetchFn = options.fetch ?? globalThis.fetch;
  }

  /** Build a same-origin URL for a known endpoint path. */
  buildUrl(path: string, query?: Record<string, QueryValue>): URL {
    const base = this.baseUrl.endsWith("/") ? this.baseUrl.slice(0, -1) : this.baseUrl;
    const relative = path.startsWith("/") ? path : `/${path}`;
    const url = new URL(`${base}${relative}`);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error(`Unsupported protocol: ${url.protocol}`);
    }
    if (url.origin !== new URL(base).origin) {
      throw new Error("URL origin mismatch (SSRF blocked)");
    }
    for (const [key, value] of Object.entries(query ?? {})) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
    return url;
  }

  /** `GET /providers/Microsoft.CustomerInsights/operations` - lists all available operations. */
  async listOperations(options: RequestOptions = {}): Promise<OperationListResult> {
    return this.send<OperationListResult>("GET", "/providers/Microsoft.CustomerInsights/operations", {
      signal: options.signal,
    });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.CustomerInsights/hubs`. */
  async listHubs(subscriptionId: string, options: RequestOptions = {}): Promise<HubListResult> {
    const path = fillPath("/subscriptions/{subscriptionId}/providers/Microsoft.CustomerInsights/hubs", {
      subscriptionId,
    });
    return this.send<HubListResult>("GET", path, { signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs`. */
  async listHubsByResourceGroup(
    resourceGroupName: string,
    subscriptionId: string,
    options: RequestOptions = {}
  ): Promise<HubListResult> {
    const path = fillPath(
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.CustomerInsights/hubs",
      { subscriptionId, resourceGroupName }
    );
    return this.send<HubListResult>("GET", path, { signal: options.signal });
  }

  /** `DELETE /.../hubs/{hubName}` - deletes the specified hub. */
  async deleteHub(params: HubParams, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${HUB_BASE}/${HUB_NAME}`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}` - gets information about the specified hub. */
  async getHub(params: HubParams, options: RequestOptions = {}): Promise<Hub> {
    return this.send<Hub>("GET", fillPath(`${HUB_BASE}/${HUB_NAME}`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `PATCH /.../hubs/{hubName}` - updates a hub. */
  async updateHub(params: HubParams, body: Hub, options: RequestOptions = {}): Promise<Hub> {
    return this.send<Hub>("PATCH", fillPath(`${HUB_BASE}/${HUB_NAME}`, { ...params }), {
      body,
      signal: options.signal,
    });
  }

  /** `PUT /.../hubs/{hubName}` - creates a hub or updates an existing one. */
  async createOrUpdateHub(params: HubParams, body: Hub, options: RequestOptions = {}): Promise<Hub> {
    return this.send<Hub>("PUT", fillPath(`${HUB_BASE}/${HUB_NAME}`, { ...params }), {
      body,
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}/authorizationPolicies`. */
  async listAuthorizationPolicies(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<AuthorizationPolicyListResult> {
    return this.send<AuthorizationPolicyListResult>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/authorizationPolicies`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}`. */
  async getAuthorizationPolicy(
    params: HubParams & { authorizationPolicyName: string },
    options: RequestOptions = {}
  ): Promise<AuthorizationPolicyResourceFormat> {
    return this.send<AuthorizationPolicyResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/authorizationPolicies/{authorizationPolicyName}`. */
  async createOrUpdateAuthorizationPolicy(
    params: HubParams & { authorizationPolicyName: string },
    body: AuthorizationPolicyResourceFormat,
    options: RequestOptions = {}
  ): Promise<AuthorizationPolicyResourceFormat> {
    return this.send<AuthorizationPolicyResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `POST /.../authorizationPolicies/{authorizationPolicyName}/regeneratePrimaryKey`. */
  async regeneratePrimaryKey(
    params: HubParams & { authorizationPolicyName: string },
    options: RequestOptions = {}
  ): Promise<AuthorizationPolicy> {
    return this.send<AuthorizationPolicy>(
      "POST",
      fillPath(
        `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}/regeneratePrimaryKey`,
        { ...params }
      ),
      { signal: options.signal }
    );
  }

  /** `POST /.../authorizationPolicies/{authorizationPolicyName}/regenerateSecondaryKey`. */
  async regenerateSecondaryKey(
    params: HubParams & { authorizationPolicyName: string },
    options: RequestOptions = {}
  ): Promise<AuthorizationPolicy> {
    return this.send<AuthorizationPolicy>(
      "POST",
      fillPath(
        `${HUB_BASE}/${HUB_NAME}/authorizationPolicies/{authorizationPolicyName}/regenerateSecondaryKey`,
        { ...params }
      ),
      { signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/connectors`. */
  async listConnectors(params: HubParams, options: RequestOptions = {}): Promise<ConnectorListResult> {
    return this.send<ConnectorListResult>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/connectors`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `DELETE /.../hubs/{hubName}/connectors/{connectorName}`. */
  async deleteConnector(
    params: HubParams & { connectorName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}/connectors/{connectorName}`. */
  async getConnector(
    params: HubParams & { connectorName: string },
    options: RequestOptions = {}
  ): Promise<ConnectorResourceFormat> {
    return this.send<ConnectorResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/connectors/{connectorName}`. */
  async createOrUpdateConnector(
    params: HubParams & { connectorName: string },
    body: ConnectorResourceFormat,
    options: RequestOptions = {}
  ): Promise<ConnectorResourceFormat> {
    return this.send<ConnectorResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `GET /.../connectors/{connectorName}/mappings`. */
  async listConnectorMappings(
    params: HubParams & { connectorName: string },
    options: RequestOptions = {}
  ): Promise<ConnectorMappingListResult> {
    return this.send<ConnectorMappingListResult>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `DELETE /.../connectors/{connectorName}/mappings/{mappingName}`. */
  async deleteConnectorMapping(
    params: HubParams & { connectorName: string; mappingName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(`${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `GET /.../connectors/{connectorName}/mappings/{mappingName}`. */
  async getConnectorMapping(
    params: HubParams & { connectorName: string; mappingName: string },
    options: RequestOptions = {}
  ): Promise<ConnectorMappingResourceFormat> {
    return this.send<ConnectorMappingResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PUT /.../connectors/{connectorName}/mappings/{mappingName}`. */
  async createOrUpdateConnectorMapping(
    params: HubParams & { connectorName: string; mappingName: string },
    body: ConnectorMappingResourceFormat,
    options: RequestOptions = {}
  ): Promise<ConnectorMappingResourceFormat> {
    return this.send<ConnectorMappingResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/connectors/{connectorName}/mappings/{mappingName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `POST /.../hubs/{hubName}/images/getDataImageUploadUrl`. */
  async getUploadUrlForData(
    params: HubParams,
    body: GetImageUploadUrlInput,
    options: RequestOptions = {}
  ): Promise<ImageDefinition> {
    return this.send<ImageDefinition>(
      "POST",
      fillPath(`${HUB_BASE}/${HUB_NAME}/images/getDataImageUploadUrl`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `POST /.../hubs/{hubName}/images/getEntityTypeImageUploadUrl`. */
  async getUploadUrlForEntityType(
    params: HubParams,
    body: GetImageUploadUrlInput,
    options: RequestOptions = {}
  ): Promise<ImageDefinition> {
    return this.send<ImageDefinition>(
      "POST",
      fillPath(`${HUB_BASE}/${HUB_NAME}/images/getEntityTypeImageUploadUrl`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/interactions`. */
  async listInteractions(
    params: HubParams,
    query: { localeCode?: string } = {},
    options: RequestOptions = {}
  ): Promise<InteractionListResult> {
    return this.send<InteractionListResult>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/interactions`, { ...params }),
      { query: { "locale-code": query.localeCode }, signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/interactions/{interactionName}`. */
  async getInteraction(
    params: HubParams & { interactionName: string },
    query: { localeCode?: string } = {},
    options: RequestOptions = {}
  ): Promise<InteractionResourceFormat> {
    return this.send<InteractionResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}`, { ...params }),
      { query: { "locale-code": query.localeCode }, signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/interactions/{interactionName}`. */
  async createOrUpdateInteraction(
    params: HubParams & { interactionName: string },
    body: InteractionResourceFormat,
    options: RequestOptions = {}
  ): Promise<InteractionResourceFormat> {
    return this.send<InteractionResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `POST /.../interactions/{interactionName}/suggestRelationshipLinks`. */
  async suggestRelationshipLinks(
    params: HubParams & { interactionName: string },
    options: RequestOptions = {}
  ): Promise<SuggestRelationshipLinksResponse> {
    return this.send<SuggestRelationshipLinksResponse>(
      "POST",
      fillPath(`${HUB_BASE}/${HUB_NAME}/interactions/{interactionName}/suggestRelationshipLinks`, {
        ...params,
      }),
      { signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/kpi`. */
  async listKpis(params: HubParams, options: RequestOptions = {}): Promise<KpiListResult> {
    return this.send<KpiListResult>("GET", fillPath(`${HUB_BASE}/${HUB_NAME}/kpi`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `DELETE /.../hubs/{hubName}/kpi/{kpiName}`. */
  async deleteKpi(params: HubParams & { kpiName: string }, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}/kpi/{kpiName}`. */
  async getKpi(
    params: HubParams & { kpiName: string },
    options: RequestOptions = {}
  ): Promise<KpiResourceFormat> {
    return this.send<KpiResourceFormat>("GET", fillPath(`${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `PUT /.../hubs/{hubName}/kpi/{kpiName}`. */
  async createOrUpdateKpi(
    params: HubParams & { kpiName: string },
    body: KpiResourceFormat,
    options: RequestOptions = {}
  ): Promise<KpiResourceFormat> {
    return this.send<KpiResourceFormat>("PUT", fillPath(`${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}`, { ...params }), {
      body,
      signal: options.signal,
    });
  }

  /** `POST /.../hubs/{hubName}/kpi/{kpiName}/reprocess`. */
  async reprocessKpi(params: HubParams & { kpiName: string }, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("POST", fillPath(`${HUB_BASE}/${HUB_NAME}/kpi/{kpiName}/reprocess`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}/links`. */
  async listLinks(params: HubParams, options: RequestOptions = {}): Promise<LinkListResult> {
    return this.send<LinkListResult>("GET", fillPath(`${HUB_BASE}/${HUB_NAME}/links`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `DELETE /.../hubs/{hubName}/links/{linkName}`. */
  async deleteLink(params: HubParams & { linkName: string }, options: RequestOptions = {}): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${HUB_BASE}/${HUB_NAME}/links/{linkName}`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}/links/{linkName}`. */
  async getLink(
    params: HubParams & { linkName: string },
    options: RequestOptions = {}
  ): Promise<LinkResourceFormat> {
    return this.send<LinkResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/links/{linkName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/links/{linkName}`. */
  async createOrUpdateLink(
    params: HubParams & { linkName: string },
    body: LinkResourceFormat,
    options: RequestOptions = {}
  ): Promise<LinkResourceFormat> {
    return this.send<LinkResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/links/{linkName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/profiles`. */
  async listProfiles(
    params: HubParams,
    query: { localeCode?: string } = {},
    options: RequestOptions = {}
  ): Promise<ProfileListResult> {
    return this.send<ProfileListResult>("GET", fillPath(`${HUB_BASE}/${HUB_NAME}/profiles`, { ...params }), {
      query: { "locale-code": query.localeCode },
      signal: options.signal,
    });
  }

  /** `DELETE /.../hubs/{hubName}/profiles/{profileName}`. */
  async deleteProfile(
    params: HubParams & { profileName: string },
    query: { localeCode?: string } = {},
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, { ...params }), {
      query: { "locale-code": query.localeCode },
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}/profiles/{profileName}`. */
  async getProfile(
    params: HubParams & { profileName: string },
    query: { localeCode?: string } = {},
    options: RequestOptions = {}
  ): Promise<ProfileResourceFormat> {
    return this.send<ProfileResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, { ...params }),
      { query: { "locale-code": query.localeCode }, signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/profiles/{profileName}`. */
  async createOrUpdateProfile(
    params: HubParams & { profileName: string },
    body: ProfileResourceFormat,
    options: RequestOptions = {}
  ): Promise<ProfileResourceFormat> {
    return this.send<ProfileResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/profiles/{profileName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `POST /.../hubs/{hubName}/profiles/{profileName}/getEnrichingKpis`. */
  async getEnrichingKpis(
    params: HubParams & { profileName: string },
    options: RequestOptions = {}
  ): Promise<readonly KpiDefinition[]> {
    return this.send<readonly KpiDefinition[]>(
      "POST",
      fillPath(`${HUB_BASE}/${HUB_NAME}/profiles/{profileName}/getEnrichingKpis`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/relationshipLinks`. */
  async listRelationshipLinks(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<RelationshipLinkListResult> {
    return this.send<RelationshipLinkListResult>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/relationshipLinks`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `DELETE /.../hubs/{hubName}/relationshipLinks/{relationshipLinkName}`. */
  async deleteRelationshipLink(
    params: HubParams & { relationshipLinkName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(`${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/relationshipLinks/{relationshipLinkName}`. */
  async getRelationshipLink(
    params: HubParams & { relationshipLinkName: string },
    options: RequestOptions = {}
  ): Promise<RelationshipLinkResourceFormat> {
    return this.send<RelationshipLinkResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/relationshipLinks/{relationshipLinkName}`. */
  async createOrUpdateRelationshipLink(
    params: HubParams & { relationshipLinkName: string },
    body: RelationshipLinkResourceFormat,
    options: RequestOptions = {}
  ): Promise<RelationshipLinkResourceFormat> {
    return this.send<RelationshipLinkResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/relationshipLinks/{relationshipLinkName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/relationships`. */
  async listRelationships(params: HubParams, options: RequestOptions = {}): Promise<RelationshipListResult> {
    return this.send<RelationshipListResult>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/relationships`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `DELETE /.../hubs/{hubName}/relationships/{relationshipName}`. */
  async deleteRelationship(
    params: HubParams & { relationshipName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(`${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/relationships/{relationshipName}`. */
  async getRelationship(
    params: HubParams & { relationshipName: string },
    options: RequestOptions = {}
  ): Promise<RelationshipResourceFormat> {
    return this.send<RelationshipResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/relationships/{relationshipName}`. */
  async createOrUpdateRelationship(
    params: HubParams & { relationshipName: string },
    body: RelationshipResourceFormat,
    options: RequestOptions = {}
  ): Promise<RelationshipResourceFormat> {
    return this.send<RelationshipResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/relationships/{relationshipName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/roleAssignments`. */
  async listRoleAssignments(
    params: HubParams,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentListResult> {
    return this.send<RoleAssignmentListResult>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/roleAssignments`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `DELETE /.../hubs/{hubName}/roleAssignments/{assignmentName}`. */
  async deleteRoleAssignment(
    params: HubParams & { assignmentName: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw(
      "DELETE",
      fillPath(`${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/roleAssignments/{assignmentName}`. */
  async getRoleAssignment(
    params: HubParams & { assignmentName: string },
    options: RequestOptions = {}
  ): Promise<RoleAssignmentResourceFormat> {
    return this.send<RoleAssignmentResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/roleAssignments/{assignmentName}`. */
  async createOrUpdateRoleAssignment(
    params: HubParams & { assignmentName: string },
    body: RoleAssignmentResourceFormat,
    options: RequestOptions = {}
  ): Promise<RoleAssignmentResourceFormat> {
    return this.send<RoleAssignmentResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/roleAssignments/{assignmentName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/roles`. */
  async listRoles(params: HubParams, options: RequestOptions = {}): Promise<RoleListResult> {
    return this.send<RoleListResult>("GET", fillPath(`${HUB_BASE}/${HUB_NAME}/roles`, { ...params }), {
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}/views`. */
  async listViews(
    params: HubParams & { userId: string },
    options: RequestOptions = {}
  ): Promise<ViewListResult> {
    return this.send<ViewListResult>("GET", fillPath(`${HUB_BASE}/${HUB_NAME}/views`, { ...params }), {
      query: { userId: params.userId },
      signal: options.signal,
    });
  }

  /** `DELETE /.../hubs/{hubName}/views/{viewName}`. */
  async deleteView(
    params: HubParams & { viewName: string; userId: string },
    options: RequestOptions = {}
  ): Promise<void> {
    await this.sendRaw("DELETE", fillPath(`${HUB_BASE}/${HUB_NAME}/views/{viewName}`, { ...params }), {
      query: { userId: params.userId },
      signal: options.signal,
    });
  }

  /** `GET /.../hubs/{hubName}/views/{viewName}`. */
  async getView(
    params: HubParams & { viewName: string; userId: string },
    options: RequestOptions = {}
  ): Promise<ViewResourceFormat> {
    return this.send<ViewResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/views/{viewName}`, { ...params }),
      { query: { userId: params.userId }, signal: options.signal }
    );
  }

  /** `PUT /.../hubs/{hubName}/views/{viewName}`. */
  async createOrUpdateView(
    params: HubParams & { viewName: string },
    body: ViewResourceFormat,
    options: RequestOptions = {}
  ): Promise<ViewResourceFormat> {
    return this.send<ViewResourceFormat>(
      "PUT",
      fillPath(`${HUB_BASE}/${HUB_NAME}/views/{viewName}`, { ...params }),
      { body, signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/widgetTypes`. */
  async listWidgetTypes(params: HubParams, options: RequestOptions = {}): Promise<WidgetTypeListResult> {
    return this.send<WidgetTypeListResult>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/widgetTypes`, { ...params }),
      { signal: options.signal }
    );
  }

  /** `GET /.../hubs/{hubName}/widgetTypes/{widgetTypeName}`. */
  async getWidgetType(
    params: HubParams & { widgetTypeName: string },
    options: RequestOptions = {}
  ): Promise<WidgetTypeResourceFormat> {
    return this.send<WidgetTypeResourceFormat>(
      "GET",
      fillPath(`${HUB_BASE}/${HUB_NAME}/widgetTypes/{widgetTypeName}`, { ...params }),
      { signal: options.signal }
    );
  }

  private async send<T>(method: string, path: string, options: SendOptions): Promise<T> {
    const result = await this.sendRaw(method, path, options);
    return result.data as T;
  }

  private async sendRaw(method: string, path: string, options: SendOptions): Promise<RawResult> {
    const url = this.buildUrl(path, { ...options.query, "api-version": this.apiVersion });
    const bodyText = options.body === undefined ? undefined : JSON.stringify(options.body);
    let lastError: unknown = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt += 1) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      const forwardAbort = (): void => controller.abort();
      options.signal?.addEventListener("abort", forwardAbort, { once: true });
      try {
        const headers = new Headers();
        for (const [key, value] of Object.entries(this.headers)) {
          headers.set(key, sanitizeHeaderValue(value));
        }
        headers.set("Accept", "application/json");
        if (bodyText !== undefined) {
          headers.set("Content-Type", "application/json");
        }
        if (this.token !== undefined) {
          headers.set("Authorization", `Bearer ${sanitizeHeaderValue(this.token)}`);
        }

        const response = await this.fetchFn(url, {
          method,
          headers,
          body: bodyText,
          signal: controller.signal,
        });
        const text = await response.text();
        const parsed = parseBody(text, response.ok);

        if (response.ok) {
          return { status: response.status, headers: response.headers, data: parsed };
        }
        if (RETRYABLE_STATUS.has(response.status) && attempt < this.maxRetries) {
          await sleep(this.retryDelay(response, attempt));
          continue;
        }
        throw new ApiError(`HTTP ${response.status} for ${method} ${path}`, response.status, parsed);
      } catch (error) {
        if (error instanceof ApiError) {
          throw error;
        }
        lastError = error;
        if (attempt < this.maxRetries) {
          await sleep(this.baseDelayMs * (attempt + 1));
          continue;
        }
        throw error;
      } finally {
        clearTimeout(timer);
        options.signal?.removeEventListener("abort", forwardAbort);
      }
    }

    if (lastError instanceof Error) {
      throw lastError;
    }
    throw new Error(`Request failed: ${method} ${path}`);
  }

  private retryDelay(response: Response, attempt: number): number {
    const retryAfter = Number(response.headers.get("Retry-After") ?? "0");
    if (Number.isFinite(retryAfter) && retryAfter > 0) {
      return Math.min(retryAfter * 1000, 2_000);
    }
    return this.baseDelayMs * (attempt + 1);
  }
}

/** Convenience factory mirroring `new CustomerInsightsClient(options)`. */
export function createClient(options: ClientOptions = {}): CustomerInsightsClient {
  return new CustomerInsightsClient(options);
}
