/**
 * Shared types and error shape of the Amazon MSK SDK kit.
 *
 * Everything here is transport-agnostic: plain TypeScript interfaces, the
 * error class raised for non-2xx responses and the documented defaults.
 */

/** Loose JSON object shape used for free-form payloads. */
export interface JsonObject {
  [key: string]: unknown;
}

/** Shape of one entry of the SDK endpoint table. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** Per-call transport options. */
export interface RequestOptions {
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

/** One query string value; arrays expand into repeated parameters. */
export type QueryValue = string | number | boolean | readonly (string | number)[] | undefined;

/** Query string parameters keyed by their wire name. */
export type QueryParams = Record<string, QueryValue>;

/** Values substituted into the `{name}` placeholders of a path template. */
export type PathParams = Record<string, string | number | boolean>;

/** Query parameters accepted by the paginated list operations. */
export interface ListQuery {
  maxResults?: number;
  nextToken?: string;
  MaxResults?: string;
  NextToken?: string;
}

/** Configuration for the MSK client. */
export interface KafkaClientConfig {
  baseUrl?: string;
  region?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  signal?: AbortSignal;
  getAuthHeader?: () => Promise<string | undefined> | string | undefined;
}

/** Error raised for every non-2xx response. */
export class KafkaApiError extends Error {
  readonly status: number;
  readonly body: unknown;
  readonly code: string | undefined;

  constructor(message: string, status: number, body: unknown, code?: string) {
    super(message);
    this.name = "KafkaApiError";
    this.status = status;
    this.body = body;
    this.code = code;
  }
}

export const DEFAULT_REGION = "us-east-1";
export const DEFAULT_BASE_URL = `https://kafka.${DEFAULT_REGION}.amazonaws.com`;

/** ISO-8601 timestamp. */
export type Timestamp = string;
/** Map of tag keys to tag values. */
export type Tags = Record<string, string>;

/** Lifecycle state of an MSK cluster. */
export type ClusterState =
  | "ACTIVE"
  | "CREATING"
  | "DELETING"
  | "FAILED"
  | "HEALING"
  | "MAINTENANCE"
  | "REBOOTING_BROKER"
  | "UPDATING";

/** Cluster flavour: fully managed provisioned or serverless. */
export type ClusterType = "PROVISIONED" | "SERVERLESS";

/** Storage tier mode of the broker volumes. */
export type StorageMode = "LOCAL" | "TIERED";

/** Monitoring level for CloudWatch metrics. */
export type EnhancedMonitoring =
  | "DEFAULT"
  | "PER_BROKER"
  | "PER_TOPIC_PER_BROKER"
  | "PER_TOPIC_PER_PARTITION";

/** State of an MSK configuration. */
export type ConfigurationState = "ACTIVE" | "DELETING" | "DELETE_FAILED";

/** State of a VPC connection. */
export type VpcConnectionState =
  | "CREATING"
  | "AVAILABLE"
  | "INACTIVE"
  | "DEACTIVATING"
  | "DELETING"
  | "FAILED"
  | "REJECTED"
  | "REJECTING";

/** Kind of node in an MSK cluster. */
export type NodeType = "BROKER";

/** Whether an Apache Kafka version can still be used. */
export type KafkaVersionStatus = "ACTIVE" | "DEPRECATED";

/** Encryption setting for client-broker traffic. */
export type ClientBroker = "TLS" | "TLS_PLAINTEXT" | "PLAINTEXT";

/** Fields of a CreateCluster request body. */
export interface CreateClusterInputFields extends JsonObject {
  brokerNodeGroupInfo: JsonObject;
  clientAuthentication?: JsonObject;
  clusterName: string;
  configurationInfo?: JsonObject;
  encryptionInfo?: JsonObject;
  enhancedMonitoring?: EnhancedMonitoring;
  openMonitoring?: JsonObject;
  kafkaVersion: string;
  loggingInfo?: JsonObject;
  numberOfBrokerNodes: number;
  tags?: Tags;
  storageMode?: StorageMode;
}

/** Fields of a CreateCluster request body. */
export interface CreateClusterInputFields extends JsonObject {
  brokerNodeGroupInfo: JsonObject;
  clientAuthentication?: JsonObject;
  clusterName: string;
  configurationInfo?: JsonObject;
  encryptionInfo?: JsonObject;
  enhancedMonitoring?: EnhancedMonitoring;
  openMonitoring?: JsonObject;
  kafkaVersion: string;
  loggingInfo?: JsonObject;
  numberOfBrokerNodes: number;
  tags?: Tags;
  storageMode?: StorageMode;
}
