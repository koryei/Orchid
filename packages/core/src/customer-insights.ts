/**
 * Shared type surface for the Azure Customer Insights management API.
 *
 * These declarations are the common vocabulary of the generated SDK client and
 * the semantic MCP server, so they live in `@factory/core` and are re-used by
 * every Customer Insights package instead of being duplicated per package.
 */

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

/** Constructor options for the Customer Insights SDK client. */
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

/** Path parameters shared by every hub-scoped operation. */
export interface HubParams {
  readonly resourceGroupName: string;
  readonly hubName: string;
  readonly subscriptionId: string;
}
