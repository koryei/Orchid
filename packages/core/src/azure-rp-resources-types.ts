/**
 * Wire model types of the Azure Resource Management API (`2015-11-01`).
 *
 * They are shared by the generated SDK client and its semantic MCP server, so
 * they live in `@factory/core` and every resource-management package re-exports
 * them instead of re-declaring the same shapes.
 */

/** Resource management error. */
export interface ResourceManagementError {
  readonly code?: string;
  readonly message?: string;
  readonly target?: string;
}

/** Error response for a resource management request. */
export interface CloudError {
  readonly error?: ResourceManagementError;
}

/** Result of the request to calculate template hash. */
export interface TemplateHashResult {
  readonly minifiedTemplate?: string;
  readonly templateHash?: string;
}

/** Display properties of a resource provider operation. */
export interface ResourceProviderOperationDisplayProperties {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly publisher?: string;
  readonly resource?: string;
}

/** Resource provider operation information. */
export interface ResourceProviderOperationDefinition {
  readonly display?: ResourceProviderOperationDisplayProperties;
  readonly name?: string;
}

/** List of resource provider operations. */
export interface ResourceProviderOperationDetailListResult {
  readonly nextLink?: string;
  readonly value?: readonly ResourceProviderOperationDefinition[];
}

/** Resource type managed by the resource provider. */
export interface ProviderResourceType {
  readonly apiVersions?: readonly string[];
  readonly locations?: readonly string[];
  readonly properties?: Readonly<Record<string, string>>;
  readonly resourceType?: string;
}

/** Resource provider information. */
export interface Provider {
  readonly id?: string;
  readonly namespace?: string;
  readonly registrationState?: string;
  readonly resourceTypes?: readonly ProviderResourceType[];
}

/** List of resource providers. */
export interface ProviderListResult {
  readonly nextLink?: string;
  readonly value?: readonly Provider[];
}

/** Resource base shape. */
export interface Resource {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly tags?: Readonly<Record<string, string>>;
  readonly type?: string;
}

/** Plan for the resource. */
export interface Plan {
  readonly name?: string;
  readonly product?: string;
  readonly promotionCode?: string;
  readonly publisher?: string;
}

/** Generic resource information. */
export interface GenericResource extends Resource {
  readonly plan?: Plan;
  readonly properties?: unknown;
}

/** Parameters for updating a resource. */
export interface GenericResourceFilter {
  readonly resourceType?: string;
  readonly tagname?: string;
  readonly tagvalue?: string;
}

/** Resource group filter. */
export interface ResourceGroupFilter {
  readonly tagName?: string;
  readonly tagValue?: string;
}

/** The resource group properties. */
export interface ResourceGroupProperties {
  readonly provisioningState?: string;
}

/** Resource group information. */
export interface ResourceGroup {
  readonly id?: string;
  readonly location: string;
  readonly name?: string;
  readonly properties?: ResourceGroupProperties;
  readonly tags?: Readonly<Record<string, string>>;
}

/** List of resource groups. */
export interface ResourceGroupListResult {
  readonly nextLink: string;
  readonly value?: readonly ResourceGroup[];
}

/** List of resources. */
export interface ResourceListResult {
  readonly nextLink: string;
  readonly value?: readonly GenericResource[];
}

/** Parameters of move resources. */
export interface ResourcesMoveInfo {
  readonly resources?: readonly string[];
  readonly targetResourceGroup?: string;
}

/** Sub-resource. */
export interface SubResource {
  readonly id?: string;
}

/** Deployment dependency information. */
export interface BasicDependency {
  readonly id?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** Deployment dependency information. */
export interface Dependency {
  readonly dependsOn?: readonly BasicDependency[];
  readonly id?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** Entity representing the reference to the template. */
export interface TemplateLink {
  readonly contentVersion?: string;
  readonly uri: string;
}

/** Entity representing the reference to the deployment parameters. */
export interface ParametersLink {
  readonly contentVersion?: string;
  readonly uri: string;
}

/** Deployment properties. */
export interface DeploymentProperties {
  readonly mode?: "Incremental" | "Complete";
  readonly parameters?: unknown;
  readonly parametersLink?: ParametersLink;
  readonly template?: unknown;
  readonly templateLink?: TemplateLink;
}

/** Deployment operation parameters. */
export interface Deployment {
  readonly properties?: DeploymentProperties;
}

/** Deployment properties with additional details. */
export interface DeploymentPropertiesExtended {
  readonly correlationId?: string;
  readonly dependencies?: readonly Dependency[];
  readonly mode?: "Incremental" | "Complete";
  readonly outputs?: unknown;
  readonly parameters?: unknown;
  readonly parametersLink?: ParametersLink;
  readonly providers?: readonly Provider[];
  readonly provisioningState?: string;
  readonly template?: unknown;
  readonly templateLink?: TemplateLink;
  readonly timestamp?: string;
}

/** Deployment information. */
export interface DeploymentExtended {
  readonly id?: string;
  readonly name: string;
  readonly properties?: DeploymentPropertiesExtended;
}

/** Deployment filter. */
export interface DeploymentExtendedFilter {
  readonly provisioningState?: string;
}

/** List of deployments. */
export interface DeploymentListResult {
  readonly nextLink?: string;
  readonly value?: readonly DeploymentExtended[];
}

/** Target resource. */
export interface TargetResource {
  readonly id?: string;
  readonly resourceName?: string;
  readonly resourceType?: string;
}

/** Deployment operation properties. */
export interface DeploymentOperationProperties {
  readonly provisioningState?: string;
  readonly statusCode?: string;
  readonly statusMessage?: unknown;
  readonly targetResource?: TargetResource;
  readonly timestamp?: string;
}

/** Deployment operation information. */
export interface DeploymentOperation {
  readonly id?: string;
  readonly operationId?: string;
  readonly properties?: DeploymentOperationProperties;
}

/** List of deployment operations. */
export interface DeploymentOperationsListResult {
  readonly nextLink?: string;
  readonly value?: readonly DeploymentOperation[];
}

/** Error response with details. */
export interface ResourceManagementErrorWithDetails extends ResourceManagementError {
  readonly details?: readonly ResourceManagementError[];
}

/** Information from validate template deployment response. */
export interface DeploymentValidateResult {
  readonly error?: ResourceManagementErrorWithDetails;
  readonly properties?: DeploymentPropertiesExtended;
}

/** Policy definition properties. */
export interface PolicyDefinitionProperties {
  readonly description?: string;
  readonly displayName?: string;
  readonly policyRule?: unknown;
}

/** Policy definition. */
export interface PolicyDefinition {
  readonly name?: string;
  readonly properties?: PolicyDefinitionProperties;
}

/** Policy assignment properties. */
export interface PolicyAssignmentProperties {
  readonly displayName?: string;
  readonly policyDefinitionId?: string;
  readonly scope?: string;
}

/** Policy assignment. */
export interface PolicyAssignment {
  readonly name?: string;
  readonly properties?: PolicyAssignmentProperties;
}

/** Policy assignment list operation result. */
export interface PolicyAssignmentListResult {
  readonly nextLink?: string;
  readonly value?: readonly PolicyAssignment[];
}

/** Tag count. */
export interface TagCount {
  readonly type?: string;
  readonly value?: string;
}

/** Tag information. */
export interface TagValue {
  readonly count?: TagCount;
  readonly id?: string;
  readonly tagValue?: string;
}

/** Tag details. */
export interface TagDetails {
  readonly count?: TagCount;
  readonly id?: string;
  readonly tagName?: string;
  readonly values?: readonly TagValue[];
}

/** List of subscription tags. */
export interface TagsListResult {
  readonly nextLink: string;
  readonly value?: readonly TagDetails[];
}
