/** Domain models of the Azure Container Registry Management API. */

/** Azure resource envelope. */
export interface Resource {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly tags?: Record<string, string>;
}

/** The status of an Azure resource at the time the operation was called. */
export interface Status {
  readonly displayStatus?: string;
  readonly message?: string;
  readonly timestamp?: string;
}

/** The SKU of a container registry. */
export interface Sku {
  readonly name?: "Classic" | "Basic" | "Standard" | "Premium";
  readonly tier?: "Classic" | "Basic" | "Standard" | "Premium";
}

/** IP rule with a specific IP or IP range in CIDR format. */
export interface IPRule {
  readonly action?: "Allow";
  readonly value?: string;
}

/** Virtual network rule. */
export interface VirtualNetworkRule {
  readonly action?: "Allow";
  readonly id?: string;
}

/** The network rule set for a container registry. */
export interface NetworkRuleSet {
  readonly defaultAction: "Allow" | "Deny";
  readonly ipRules?: readonly IPRule[];
  readonly virtualNetworkRules?: readonly VirtualNetworkRule[];
}

/** The properties of a storage account for a container registry. */
export interface StorageAccountProperties {
  readonly id: string;
}

/** The properties of a container registry. */
export interface RegistryProperties {
  readonly adminUserEnabled?: boolean;
  readonly creationDate?: string;
  readonly loginServer?: string;
  readonly networkRuleSet?: NetworkRuleSet;
  readonly provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
  readonly status?: Status;
  readonly storageAccount?: StorageAccountProperties;
}

/** An object that represents a container registry. */
export interface Registry extends Resource {
  readonly properties?: RegistryProperties;
  readonly sku: Sku;
}

/** The parameters for updating the properties of a container registry. */
export interface RegistryPropertiesUpdateParameters {
  readonly adminUserEnabled?: boolean;
  readonly networkRuleSet?: NetworkRuleSet;
  readonly storageAccount?: StorageAccountProperties;
}

/** The parameters for updating a container registry. */
export interface RegistryUpdateParameters {
  readonly properties?: RegistryPropertiesUpdateParameters;
  readonly sku?: Sku;
  readonly tags?: Record<string, string>;
}

/** The result of a request to list container registries. */
export interface RegistryListResult {
  readonly nextLink?: string;
  readonly value?: readonly Registry[];
}

/** A request to check whether a container registry name is available. */
export interface RegistryNameCheckRequest {
  readonly name: string;
  readonly type: "Microsoft.ContainerRegistry/registries";
}

/** The result of a request to check the availability of a container registry name. */
export interface RegistryNameStatus {
  readonly message?: string;
  readonly nameAvailable?: boolean;
  readonly reason?: string;
}

/** The login password for the container registry. */
export interface RegistryPassword {
  readonly name?: "password" | "password2";
  readonly value?: string;
}

/** The response from the ListCredentials operation. */
export interface RegistryListCredentialsResult {
  readonly passwords?: readonly RegistryPassword[];
  readonly username?: string;
}

/** The parameters used to regenerate the login credential. */
export interface RegenerateCredentialParameters {
  readonly name: "password" | "password2";
}

/** An object that represents quarantine policy for a container registry. */
export interface QuarantinePolicy {
  readonly status?: "enabled" | "disabled";
}

/** An object that represents content trust policy for a container registry. */
export interface TrustPolicy {
  readonly status?: "enabled" | "disabled";
  readonly type?: "Notary";
}

/** An object that represents policies for a container registry. */
export interface RegistryPolicies {
  readonly quarantinePolicy?: QuarantinePolicy;
  readonly trustPolicy?: TrustPolicy;
}

/** The quota usage for a container registry. */
export interface RegistryUsage {
  readonly currentValue?: number;
  readonly limit?: number;
  readonly name?: string;
  readonly unit?: "Count" | "Bytes";
}

/** The result of a request to get container registry quota usages. */
export interface RegistryUsageListResult {
  readonly value?: readonly RegistryUsage[];
}

/** The credentials used to authenticate with the source registry. */
export interface ImportSourceCredentials {
  readonly password: string;
  readonly username?: string;
}

/** The source of an import operation. */
export interface ImportSource {
  readonly credentials?: ImportSourceCredentials;
  readonly registryUri?: string;
  readonly resourceId?: string;
  readonly sourceImage: string;
}

/** The parameters of an import image operation. */
export interface ImportImageParameters {
  readonly mode?: "NoForce" | "Force";
  readonly source: ImportSource;
  readonly targetTags?: readonly string[];
  readonly untaggedTargetRepositories?: readonly string[];
}

/** The properties of a replication. */
export interface ReplicationProperties {
  readonly provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
  readonly status?: Status;
}

/** An object that represents a replication for a container registry. */
export interface Replication extends Resource {
  readonly properties?: ReplicationProperties;
}

/** The result of a request to list replications for a container registry. */
export interface ReplicationListResult {
  readonly nextLink?: string;
  readonly value?: readonly Replication[];
}

/** The parameters for updating a replication. */
export interface ReplicationUpdateParameters {
  readonly tags?: Record<string, string>;
}

/** The properties of a webhook. */
export interface WebhookProperties {
  readonly actions: readonly ("push" | "delete" | "quarantine" | "chart_push" | "chart_delete")[];
  readonly provisioningState?: "Creating" | "Updating" | "Deleting" | "Succeeded" | "Failed" | "Canceled";
  readonly scope?: string;
  readonly status?: "enabled" | "disabled";
}

/** An object that represents a webhook for a container registry. */
export interface Webhook extends Resource {
  readonly properties?: WebhookProperties;
}

/** The parameters for creating the properties of a webhook. */
export interface WebhookPropertiesCreateParameters {
  readonly actions: readonly ("push" | "delete" | "quarantine" | "chart_push" | "chart_delete")[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri: string;
  readonly status?: "enabled" | "disabled";
}

/** The parameters for creating a webhook. */
export interface WebhookCreateParameters {
  readonly location: string;
  readonly properties?: WebhookPropertiesCreateParameters;
  readonly tags?: Record<string, string>;
}

/** The parameters for updating the properties of a webhook. */
export interface WebhookPropertiesUpdateParameters {
  readonly actions?: readonly ("push" | "delete" | "quarantine" | "chart_push" | "chart_delete")[];
  readonly customHeaders?: Record<string, string>;
  readonly scope?: string;
  readonly serviceUri?: string;
  readonly status?: "enabled" | "disabled";
}

/** The parameters for updating a webhook. */
export interface WebhookUpdateParameters {
  readonly properties?: WebhookPropertiesUpdateParameters;
  readonly tags?: Record<string, string>;
}

/** The result of a request to list webhooks for a container registry. */
export interface WebhookListResult {
  readonly nextLink?: string;
  readonly value?: readonly Webhook[];
}

/** The configuration of service URI and custom headers for the webhook. */
export interface CallbackConfig {
  readonly customHeaders?: Record<string, string>;
  readonly serviceUri: string;
}

/** The basic information of an event. */
export interface EventInfo {
  readonly id?: string;
}

/** The content of the event request message. */
export interface EventContent {
  readonly action?: string;
  readonly id?: string;
  readonly timestamp?: string;
}

/** The event request message sent to the service URI. */
export interface EventRequestMessage {
  readonly content?: EventContent;
  readonly headers?: Record<string, string>;
  readonly method?: string;
  readonly requestUri?: string;
  readonly version?: string;
}

/** The event response message received from the service URI. */
export interface EventResponseMessage {
  readonly content?: string;
  readonly headers?: Record<string, string>;
  readonly reasonPhrase?: string;
  readonly statusCode?: string;
  readonly version?: string;
}

/** The event for a webhook. */
export interface Event extends EventInfo {
  readonly eventRequestMessage?: EventRequestMessage;
  readonly eventResponseMessage?: EventResponseMessage;
}

/** The result of a request to list events for a webhook. */
export interface EventListResult {
  readonly nextLink?: string;
  readonly value?: readonly Event[];
}

/** The display information for a container registry operation. */
export interface OperationDisplayDefinition {
  readonly description?: string;
  readonly operation?: string;
  readonly provider?: string;
  readonly resource?: string;
}

/** The definition of Azure Monitoring metric. */
export interface OperationMetricSpecificationDefinition {
  readonly aggregationType?: string;
  readonly displayDescription?: string;
  readonly displayName?: string;
  readonly internalMetricName?: string;
  readonly name?: string;
  readonly unit?: string;
}

/** The definition of Azure Monitoring metrics list. */
export interface OperationServiceSpecificationDefinition {
  readonly metricSpecifications?: readonly OperationMetricSpecificationDefinition[];
}

/** The definition of Azure Monitoring properties. */
export interface OperationPropertiesDefinition {
  readonly serviceSpecification?: OperationServiceSpecificationDefinition;
}

/** The definition of a container registry operation. */
export interface OperationDefinition {
  readonly display?: OperationDisplayDefinition;
  readonly name?: string;
  readonly origin?: string;
  readonly properties?: OperationPropertiesDefinition;
}

/** The result of a request to list container registry operations. */
export interface OperationListResult {
  readonly nextLink?: string;
  readonly value?: readonly OperationDefinition[];
}
