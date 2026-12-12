/**
 * Domain vocabulary of the Azure IoT Hub Resource Provider (api-version
 * 2017-07-01): the ARM envelope types of every documented response.
 */
import type { JsonObject } from "./client";

/** The error envelope returned by the Azure ARM API. */
export interface ErrorDetails extends JsonObject {
  readonly Code?: string;
  readonly Details?: string;
  readonly HttpStatusCode?: string;
  readonly Message?: string;
}

/** One IoT Hub REST API operation. */
export interface Operation extends JsonObject {
  readonly name?: string;
  readonly display?: {
    readonly provider?: string;
    readonly resource?: string;
    readonly operation?: string;
  };
}

/** Result of the request to list IoT Hub operations. */
export interface OperationListResult extends JsonObject {
  readonly value?: readonly Operation[];
  readonly nextLink?: string;
}

/** The properties of the provisioned Event Hub-compatible endpoint. */
export interface EventHubProperties extends JsonObject {
  readonly endpoint?: string;
  readonly partitionCount?: number;
  readonly partitionIds?: readonly string[];
  readonly path?: string;
  readonly retentionTimeInDays?: number;
}

/** The IP filter rules for the IoT hub. */
export interface IpFilterRule extends JsonObject {
  readonly filterName?: string;
  readonly action?: string;
  readonly ipMask?: string;
}

/** Information about the SKU of the IoT hub. */
export interface IotHubSkuInfo extends JsonObject {
  readonly name?: string;
  readonly tier?: string;
  readonly capacity?: number;
}

/** The properties of an IoT hub. */
export interface IotHubProperties extends JsonObject {
  readonly hostName?: string;
  readonly provisioningState?: string;
  readonly comments?: string;
  readonly features?: string;
  readonly enableFileUploadNotifications?: boolean;
  readonly authorizationPolicies?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly eventHubEndpoints?: Record<string, EventHubProperties>;
  readonly messagingEndpoints?: Record<string, JsonObject>;
  readonly storageEndpoints?: Record<string, JsonObject>;
  readonly ipFilterRules?: readonly IpFilterRule[];
  readonly cloudToDevice?: JsonObject;
  readonly operationsMonitoringProperties?: JsonObject;
  readonly routing?: JsonObject;
}

/** The description of an IoT hub. */
export interface IotHubDescription extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly location?: string;
  readonly etag?: string;
  readonly tags?: Record<string, string>;
  readonly properties?: IotHubProperties;
  readonly resourcegroup?: string;
  readonly subscriptionid?: string;
  readonly sku?: IotHubSkuInfo;
}

/** The JSON-serialized array of IotHubDescription objects with a next link. */
export interface IotHubDescriptionListResult extends JsonObject {
  readonly value?: readonly IotHubDescription[];
  readonly nextLink?: string;
}

/** The properties indicating whether a given IoT hub name is available. */
export interface IotHubNameAvailabilityInfo extends JsonObject {
  readonly nameAvailable?: boolean;
  readonly reason?: string;
  readonly message?: string;
}

/** Input values for the name availability check. */
export interface OperationInputs extends JsonObject {
  readonly Name: string;
}

/** The properties of an IoT hub shared access policy. */
export interface SharedAccessSignatureAuthorizationRule extends JsonObject {
  readonly keyName?: string;
  readonly primaryKey?: string;
  readonly secondaryKey?: string;
  readonly rights?: string;
}

/** The list of shared access policies with a next link. */
export interface SharedAccessSignatureAuthorizationRuleListResult extends JsonObject {
  readonly value?: readonly SharedAccessSignatureAuthorizationRule[];
  readonly nextLink?: string;
}

/** Identity registry statistics. */
export interface RegistryStatistics extends JsonObject {
  readonly totalDeviceCount?: number;
  readonly enabledDeviceCount?: number;
  readonly disabledDeviceCount?: number;
}

/** The description of an X509 CA Certificate. */
export interface CertificateProperties extends JsonObject {
  readonly subject?: string;
  readonly expiry?: string;
  readonly thumbprint?: string;
  readonly isVerified?: boolean;
  readonly created?: string;
  readonly updated?: string;
}

/** The X509 Certificate. */
export interface CertificateDescription extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: CertificateProperties;
}

/** The X509 Certificate including the challenge nonce. */
export interface CertificateWithNonceDescription extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly etag?: string;
  readonly properties?: CertificateProperties & { readonly verificationCode?: string };
}

/** The JSON-serialized array of Certificate objects. */
export interface CertificateListDescription extends JsonObject {
  readonly value?: readonly CertificateDescription[];
}

/** The JSON-serialized X509 Certificate body. */
export interface CertificateBodyDescription extends JsonObject {
  readonly certificate?: string;
}

/** The JSON-serialized leaf certificate used for verification. */
export interface CertificateVerificationDescription extends JsonObject {
  readonly certificate?: string;
}

/** The JSON-serialized array of consumer group names with a next link. */
export interface EventHubConsumerGroupsListResult extends JsonObject {
  readonly value?: readonly string[];
  readonly nextLink?: string;
}

/** The properties of the EventHubConsumerGroupInfo object. */
export interface EventHubConsumerGroupInfo extends JsonObject {
  readonly id?: string;
  readonly name?: string;
  readonly tags?: Record<string, string>;
}

/** Use to provide parameters when requesting an export of all devices. */
export interface ExportDevicesRequest extends JsonObject {
  readonly ExportBlobContainerUri: string;
  readonly ExcludeKeys: boolean;
}

/** Use to provide parameters when requesting an import of all devices. */
export interface ImportDevicesRequest extends JsonObject {
  readonly InputBlobContainerUri: string;
  readonly OutputBlobContainerUri: string;
}

/** The properties of the Job Response object. */
export interface JobResponse extends JsonObject {
  readonly jobId?: string;
  readonly status?: string;
  readonly startTimeUtc?: string;
  readonly endTimeUtc?: string;
  readonly type?: string;
  readonly statusMessage?: string;
  readonly parentJobId?: string;
  readonly failureReason?: string;
}

/** The JSON-serialized array of JobResponse objects with a next link. */
export interface JobResponseListResult extends JsonObject {
  readonly value?: readonly JobResponse[];
  readonly nextLink?: string;
}

/** Quota metrics properties. */
export interface IotHubQuotaMetricInfo extends JsonObject {
  readonly Name?: string;
  readonly CurrentValue?: number;
  readonly MaxValue?: number;
}

/** The JSON-serialized array of IotHubQuotaMetricInfo objects with a next link. */
export interface IotHubQuotaMetricInfoListResult extends JsonObject {
  readonly value?: readonly IotHubQuotaMetricInfo[];
  readonly nextLink?: string;
}

/** IoT Hub capacity information. */
export interface IotHubCapacity extends JsonObject {
  readonly minimum?: number;
  readonly maximum?: number;
  readonly default?: number;
  readonly scaleType?: string;
}

/** SKU properties. */
export interface IotHubSkuDescription extends JsonObject {
  readonly resourceType?: string;
  readonly sku?: IotHubSkuInfo;
  readonly capacity?: IotHubCapacity;
}

/** The JSON-serialized array of IotHubSkuDescription objects with a next link. */
export interface IotHubSkuDescriptionListResult extends JsonObject {
  readonly value?: readonly IotHubSkuDescription[];
  readonly nextLink?: string;
}
