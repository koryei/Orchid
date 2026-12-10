/**
 * Wire types for the Google Serverless VPC Access API v1, transcribed from
 * `specs/valid/apisguru-apis-googleapis.com-vpcaccess-v1-openapi.json`.
 */

/** The subnet in which to house a connector. */
export interface Subnet {
  /** Subnet name (relative, not fully qualified). */
  name?: string;
  /** Project in which the subnet exists. */
  projectId?: string;
}

/** Lifecycle state of a Serverless VPC Access connector. */
export type ConnectorState =
  | "STATE_UNSPECIFIED"
  | "READY"
  | "CREATING"
  | "DELETING"
  | "ERROR"
  | "UPDATING";

/** Definition of a Serverless VPC Access connector. */
export interface Connector {
  /** Output only. List of projects using the connector. */
  connectedProjects?: string[];
  /** The range of internal addresses in RFC 4632 notation, e.g. `10.132.0.0/28`. */
  ipCidrRange?: string;
  /** Machine type of the VM instance underlying the connector. */
  machineType?: string;
  /** Maximum number of instances in the autoscaling group underlying the connector. */
  maxInstances?: number;
  /** Maximum throughput of the connector in Mbps. */
  maxThroughput?: number;
  /** Minimum number of instances in the autoscaling group underlying the connector. */
  minInstances?: number;
  /** Minimum throughput of the connector in Mbps. */
  minThroughput?: number;
  /** The resource name in the format `projects/*\/locations/*\/connectors/*`. */
  name?: string;
  /** Name of a VPC network. */
  network?: string;
  /** Output only. State of the VPC access connector. */
  state?: ConnectorState;
  /** The subnet in which to house the VPC Access Connector. */
  subnet?: Subnet;
}

/** A logical error model as defined by `google.rpc.Status`. */
export interface GoogleRpcStatus {
  /** The status code, an enum value of `google.rpc.Code`. */
  code?: number;
  /** A list of messages that carry the error details. */
  details?: Record<string, unknown>[];
  /** A developer-facing error message in English. */
  message?: string;
}

/** This resource represents a long-running operation. */
export interface Operation {
  /** True when the operation is completed and `error` or `response` is available. */
  done?: boolean;
  /** The error result of the operation in case of failure or cancellation. */
  error?: GoogleRpcStatus;
  /** Service-specific metadata associated with the operation. */
  metadata?: Record<string, unknown>;
  /** The server-assigned name of the operation. */
  name?: string;
  /** The normal, successful response of the operation. */
  response?: Record<string, unknown>;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  /** The friendly name for this location, typically a nearby city name. */
  displayName?: string;
  /** Cross-service attributes for the location. */
  labels?: Record<string, string>;
  /** The canonical id for this location, e.g. `us-east1`. */
  locationId?: string;
  /** Service-specific metadata about the location. */
  metadata?: Record<string, unknown>;
  /** Resource name for the location. */
  name?: string;
}

/** Response for listing Serverless VPC Access connectors. */
export interface ListConnectorsResponse {
  /** List of Serverless VPC Access connectors. */
  connectors?: Connector[];
  /** Continuation token. */
  nextPageToken?: string;
}

/** The response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  /** A list of locations that match the specified filter in the request. */
  locations?: Location[];
  /** The standard List next-page token. */
  nextPageToken?: string;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  /** The standard List next-page token. */
  nextPageToken?: string;
  /** A list of operations that match the specified filter in the request. */
  operations?: Operation[];
}
