/**
 * Public type surface for the Azure Resource Management SDK (2018-02-01).
 * Every declaration here is type-only, so it costs nothing in the bundle.
 */

export interface SdkEndpoint {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Loose bag of path parameters, query parameters and an optional request body. */
export interface RequestInput {
  readonly [key: string]: unknown;
}

export interface AzureResource {
  id?: string;
  name?: string;
  type?: string;
}

export interface Resource extends AzureResource {
  location?: string;
  tags?: Record<string, string>;
}

export interface GenericResource extends Resource {
  identity?: Identity;
  kind?: string;
  managedBy?: string;
  plan?: Plan;
  properties?: Record<string, unknown>;
  sku?: Sku;
}

export interface Identity {
  principalId?: string;
  tenantId?: string;
  type?: "SystemAssigned" | "UserAssigned" | "SystemAssigned, UserAssigned" | "None";
}

export interface Plan {
  name?: string;
  product?: string;
  promotionCode?: string;
  publisher?: string;
  version?: string;
}

export interface Sku {
  capacity?: number;
  family?: string;
  model?: string;
  name?: string;
  size?: string;
  tier?: string;
}

export interface ProviderResourceType {
  aliases?: AliasType[];
  apiVersions?: string[];
  locations?: string[];
  properties?: Record<string, string>;
  resourceType?: string;
}

export interface AliasType {
  name?: string;
  paths?: AliasPathType[];
}

export interface AliasPathType {
  apiVersions?: string[];
  path?: string;
}

export interface Provider {
  id?: string;
  namespace?: string;
  registrationState?: string;
  resourceTypes?: ProviderResourceType[];
}

export interface ProviderListResult {
  nextLink?: string;
  value?: Provider[];
}

export interface ResourceGroupProperties {
  provisioningState?: string;
}

export interface ResourceGroup extends Resource {
  managedBy?: string;
  properties?: ResourceGroupProperties;
}

export interface ResourceGroupPatchable {
  managedBy?: string;
  name?: string;
  properties?: ResourceGroupProperties;
  tags?: Record<string, string>;
}

export interface ResourceGroupListResult {
  nextLink?: string;
  value?: ResourceGroup[];
}

export interface ResourceGroupExportResult {
  error?: ResourceManagementErrorWithDetails;
  template?: Record<string, unknown>;
}

export interface ResourceListResult {
  nextLink?: string;
  value?: GenericResource[];
}

export interface ResourcesMoveInfo {
  resources?: string[];
  targetResourceGroup?: string;
}

export interface ExportTemplateRequest {
  options?: string;
  resources?: string[];
}

export interface TagCount {
  type?: string;
  value?: number;
}

export interface TagValue extends AzureResource {
  count?: TagCount;
  tagValue?: string;
}

export interface TagDetails extends AzureResource {
  count?: TagCount;
  tagName?: string;
  values?: TagValue[];
}

export interface TagsListResult {
  nextLink?: string;
  value?: TagDetails[];
}

export interface TemplateHashResult {
  minifiedTemplate?: string;
  templateHash?: string;
}

export interface DebugSetting {
  detailLevel?: string;
}

export interface OnErrorDeployment {
  deploymentName?: string;
  type?: "LastSuccessful" | "SpecificDeployment";
}

export interface OnErrorDeploymentExtended extends OnErrorDeployment {
  provisioningState?: string;
}

export interface ParametersLink {
  contentVersion?: string;
  uri: string;
}

export interface TemplateLink {
  contentVersion?: string;
  uri: string;
}

export interface DeploymentProperties {
  debugSetting?: DebugSetting;
  mode: "Incremental" | "Complete";
  onErrorDeployment?: OnErrorDeployment;
  parameters?: Record<string, unknown>;
  parametersLink?: ParametersLink;
  template?: Record<string, unknown>;
  templateLink?: TemplateLink;
}

export interface Deployment {
  properties: DeploymentProperties;
}

export interface DeploymentPropertiesExtended {
  correlationId?: string;
  debugSetting?: DebugSetting;
  dependencies?: Dependency[];
  mode?: "Incremental" | "Complete";
  onErrorDeployment?: OnErrorDeploymentExtended;
  outputs?: Record<string, unknown>;
  parameters?: Record<string, unknown>;
  parametersLink?: ParametersLink;
  providers?: Provider[];
  provisioningState?: string;
  template?: Record<string, unknown>;
  templateLink?: TemplateLink;
  timestamp?: string;
}

export interface BasicDependency {
  id?: string;
  resourceName?: string;
  resourceType?: string;
}

export interface Dependency extends BasicDependency {
  dependsOn?: BasicDependency[];
}

export interface DeploymentExtended extends AzureResource {
  properties?: DeploymentPropertiesExtended;
}

export interface DeploymentListResult {
  nextLink?: string;
  value?: DeploymentExtended[];
}

export interface DeploymentExportResult {
  template?: Record<string, unknown>;
}

export interface ResourceManagementErrorWithDetails {
  code?: string;
  details?: ResourceManagementErrorWithDetails[];
  message?: string;
  target?: string;
}

export interface DeploymentValidateResult {
  error?: ResourceManagementErrorWithDetails;
  properties?: DeploymentPropertiesExtended;
}

export interface HttpMessage {
  content?: Record<string, unknown>;
}

export interface TargetResource {
  id?: string;
  resourceName?: string;
  resourceType?: string;
}

export interface DeploymentOperationProperties {
  provisioningState?: string;
  request?: HttpMessage;
  response?: HttpMessage;
  serviceRequestId?: string;
  statusCode?: string;
  statusMessage?: Record<string, unknown>;
  targetResource?: TargetResource;
  timestamp?: string;
}

export interface DeploymentOperation extends AzureResource {
  operationId?: string;
  properties?: DeploymentOperationProperties;
}

export interface DeploymentOperationsListResult {
  nextLink?: string;
  value?: DeploymentOperation[];
}

export interface CloudError {
  error?: {
    additionalInfo?: { info?: Record<string, unknown>; type?: string }[];
    code?: string;
    details?: ResourceManagementErrorWithDetails[];
    message?: string;
    target?: string;
  };
}

export interface OAuthToken {
  readonly accessToken: string;
  readonly tokenType?: string;
  readonly expiresAt?: number;
}

export interface TokenProvider {
  getToken(): Promise<OAuthToken> | OAuthToken;
}

export interface ClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
  headers?: Record<string, string>;
  apiVersion?: string;
  maxRetries?: number;
  baseDelayMs?: number;
  timeoutMs?: number;
  maxDelayMs?: number;
  maxAuthRetries?: number;
  tokenProvider?: TokenProvider;
}

export interface SubscriptionScope {
  subscriptionId: string;
}

export interface ResourceGroupScope extends SubscriptionScope {
  resourceGroupName: string;
}

export interface DeploymentScope extends ResourceGroupScope {
  deploymentName: string;
}

export interface ResourceScope extends ResourceGroupScope {
  resourceProviderNamespace: string;
  parentResourcePath: string;
  resourceType: string;
  resourceName: string;
}

export interface ResourceIdScope {
  resourceId: string;
}

export interface TagScope extends SubscriptionScope {
  tagName: string;
}

export interface TagValueScope extends TagScope {
  tagValue: string;
}

/** Typed surface of every operation. Erased at runtime: the implementation is the ROWS loop. */
export interface ResourceManagementApi {
  calculateTemplateHash(template: Record<string, unknown>): Promise<TemplateHashResult | undefined>;
  listProviders(params: SubscriptionScope & { top?: number; expand?: string }): Promise<ProviderListResult | undefined>;
  getProvider(params: SubscriptionScope & { resourceProviderNamespace: string; expand?: string }): Promise<Provider | undefined>;
  registerProvider(params: SubscriptionScope & { resourceProviderNamespace: string }): Promise<Provider | undefined>;
  unregisterProvider(params: SubscriptionScope & { resourceProviderNamespace: string }): Promise<Provider | undefined>;
  listResourcesByResourceGroup(params: ResourceGroupScope & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult | undefined>;
  moveResources(params: SubscriptionScope & { sourceResourceGroupName: string; body: ResourcesMoveInfo }): Promise<void>;
  validateMoveResources(params: SubscriptionScope & { sourceResourceGroupName: string; body: ResourcesMoveInfo }): Promise<void>;
  listResourceGroups(params: SubscriptionScope & { filter?: string; top?: number }): Promise<ResourceGroupListResult | undefined>;
  deleteResourceGroup(params: ResourceGroupScope): Promise<void>;
  getResourceGroup(params: ResourceGroupScope): Promise<ResourceGroup | undefined>;
  checkResourceGroupExistence(params: ResourceGroupScope): Promise<boolean>;
  updateResourceGroup(params: ResourceGroupScope & { body: ResourceGroupPatchable }): Promise<ResourceGroup | undefined>;
  createOrUpdateResourceGroup(params: ResourceGroupScope & { body: ResourceGroup }): Promise<ResourceGroup | undefined>;
  listDeploymentOperations(params: DeploymentScope & { top?: number }): Promise<DeploymentOperationsListResult | undefined>;
  getDeploymentOperation(params: DeploymentScope & { operationId: string }): Promise<DeploymentOperation | undefined>;
  exportResourceGroupTemplate(params: ResourceGroupScope & { body: ExportTemplateRequest }): Promise<ResourceGroupExportResult | undefined>;
  listDeploymentsByResourceGroup(params: ResourceGroupScope & { filter?: string; top?: number }): Promise<DeploymentListResult | undefined>;
  deleteDeployment(params: DeploymentScope): Promise<void>;
  getDeployment(params: DeploymentScope): Promise<DeploymentExtended | undefined>;
  checkDeploymentExistence(params: DeploymentScope): Promise<boolean>;
  createOrUpdateDeployment(params: DeploymentScope & { body: Deployment }): Promise<DeploymentExtended | undefined>;
  cancelDeployment(params: DeploymentScope): Promise<void>;
  exportDeploymentTemplate(params: DeploymentScope): Promise<DeploymentExportResult | undefined>;
  validateDeployment(params: DeploymentScope & { body: Deployment }): Promise<DeploymentValidateResult | undefined>;
  deleteResource(params: ResourceScope): Promise<void>;
  getResource(params: ResourceScope): Promise<GenericResource | undefined>;
  checkResourceExistence(params: ResourceScope): Promise<boolean>;
  updateResource(params: ResourceScope & { body: GenericResource }): Promise<GenericResource | undefined>;
  createOrUpdateResource(params: ResourceScope & { body: GenericResource }): Promise<GenericResource | undefined>;
  listResources(params: SubscriptionScope & { filter?: string; expand?: string; top?: number }): Promise<ResourceListResult | undefined>;
  listTags(params: SubscriptionScope): Promise<TagsListResult | undefined>;
  deleteTag(params: TagScope): Promise<void>;
  createOrUpdateTag(params: TagScope): Promise<TagDetails | undefined>;
  deleteTagValue(params: TagValueScope): Promise<void>;
  createOrUpdateTagValue(params: TagValueScope): Promise<TagValue | undefined>;
  deleteResourceById(params: ResourceIdScope & { apiVersion?: string }): Promise<void>;
  getResourceById(params: ResourceIdScope): Promise<GenericResource | undefined>;
  checkResourceExistenceById(params: ResourceIdScope): Promise<boolean>;
  updateResourceById(params: ResourceIdScope & { body: GenericResource }): Promise<GenericResource | undefined>;
  createOrUpdateResourceById(params: ResourceIdScope & { body: GenericResource }): Promise<GenericResource | undefined>;
}
