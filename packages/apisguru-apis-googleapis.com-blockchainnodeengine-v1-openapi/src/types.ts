/**
 * Type definitions for the Blockchain Node Engine API v1, mirroring the
 * schemas of `specs/valid/apisguru-apis-googleapis.com-blockchainnodeengine-v1-openapi.json`.
 */

/** A JSON object with arbitrary keys, used for free-form metadata maps. */
export type JsonObject = Record<string, unknown>;

/** A generic empty message, used as the response of side-effect-only calls. */
export interface GoogleProtobufEmpty {
  readonly [key: string]: never;
}

/** The `Status` error model returned inside a failed long-running operation. */
export interface Status {
  /** The status code, an enum value of google.rpc.Code. */
  readonly code?: number;
  /** A developer-facing error message, in English. */
  readonly message?: string;
  /** Messages carrying the error details. */
  readonly details?: readonly JsonObject[];
}

/** This resource represents a long-running operation produced by a network API call. */
export interface Operation {
  /** The server-assigned name, unique within the originating service. */
  readonly name?: string;
  /** Service-specific metadata associated with the operation. */
  readonly metadata?: JsonObject;
  /** `false` while in progress, `true` once `error` or `response` is available. */
  readonly done?: boolean;
  /** The error result of the operation in case of failure or cancellation. */
  readonly error?: Status;
  /** The normal, successful response of the operation. */
  readonly response?: JsonObject;
}

/** Metadata describing a long-running operation. */
export interface OperationMetadata {
  /** API version used to start the operation. */
  readonly apiVersion?: string;
  /** The time the operation was created. */
  readonly createTime?: string;
  /** The time the operation finished running. */
  readonly endTime?: string;
  /** Whether the user has requested cancellation of the operation. */
  readonly requestedCancellation?: boolean;
  /** Human-readable status of the operation, if any. */
  readonly statusMessage?: string;
  /** Server-defined resource path for the target of the operation. */
  readonly target?: string;
  /** Name of the verb executed by the operation. */
  readonly verb?: string;
}

/** The response message for `Operations.ListOperations`. */
export interface ListOperationsResponse {
  /** A list of operations that matches the specified filter in the request. */
  readonly operations?: readonly Operation[];
  /** The standard List next-page token. */
  readonly nextPageToken?: string;
}

/** The request message for `Operations.CancelOperation`. */
export interface CancelOperationRequest {
  readonly [key: string]: never;
}

/** A resource that represents a Google Cloud location. */
export interface Location {
  /** Resource name for the location. */
  readonly name?: string;
  /** The canonical id for this location, for example `"us-east1"`. */
  readonly locationId?: string;
  /** The friendly name for this location, typically a nearby city name. */
  readonly displayName?: string;
  /** Cross-service attributes for the location. */
  readonly labels?: Record<string, string>;
  /** Service-specific metadata, for example the available capacity. */
  readonly metadata?: JsonObject;
}

/** The response message for `Locations.ListLocations`. */
export interface ListLocationsResponse {
  /** A list of locations that matches the specified filter in the request. */
  readonly locations?: readonly Location[];
  /** The standard List next-page token. */
  readonly nextPageToken?: string;
}

/** Ethereum execution-client specific details. */
export interface GethDetails {
  /** Blockchain garbage collection mode. */
  readonly garbageCollectionMode?: "GARBAGE_COLLECTION_MODE_UNSPECIFIED" | "FULL" | "ARCHIVE";
}

/** Configuration for validator-related parameters on the beacon client. */
export interface ValidatorConfig {
  /** An Ethereum address the beacon client sends fee rewards to by default. */
  readonly beaconFeeRecipient?: string;
  /** When true, deploys a GCP-managed validator client alongside the beacon client. */
  readonly managedValidatorClient?: boolean;
  /** URLs for MEV-relay services to use for block building. */
  readonly mevRelayUrls?: readonly string[];
}

/** Contains endpoint information specific to Ethereum nodes. */
export interface EthereumEndpoints {
  /** The assigned URL for the node's Beacon API endpoint. */
  readonly beaconApiEndpoint?: string;
  /** The assigned URL for the node's Beacon Prometheus metrics endpoint. */
  readonly beaconPrometheusMetricsApiEndpoint?: string;
  /** The assigned URL for the node's execution client Prometheus metrics endpoint. */
  readonly executionClientPrometheusMetricsApiEndpoint?: string;
}

/** Ethereum-specific blockchain node details. */
export interface EthereumDetails {
  /** Ethereum-specific endpoint information. */
  readonly additionalEndpoints?: EthereumEndpoints;
  /** Enables JSON-RPC access to functions in the `admin` namespace. */
  readonly apiEnableAdmin?: boolean;
  /** Enables JSON-RPC access to functions in the `debug` namespace. */
  readonly apiEnableDebug?: boolean;
  /** The consensus client. */
  readonly consensusClient?:
    | "CONSENSUS_CLIENT_UNSPECIFIED"
    | "LIGHTHOUSE"
    | "ERIGON_EMBEDDED_CONSENSUS_LAYER";
  /** The execution client. */
  readonly executionClient?: "EXECUTION_CLIENT_UNSPECIFIED" | "GETH" | "ERIGON";
  /** Details for the Geth execution client. */
  readonly gethDetails?: GethDetails;
  /** The Ethereum environment being accessed. */
  readonly network?:
    | "NETWORK_UNSPECIFIED"
    | "MAINNET"
    | "TESTNET_GOERLI_PRATER"
    | "TESTNET_SEPOLIA"
    | "TESTNET_HOLESKY";
  /** The type of Ethereum node. */
  readonly nodeType?: "NODE_TYPE_UNSPECIFIED" | "LIGHT" | "FULL" | "ARCHIVE";
  /** Configuration for validator-related parameters. */
  readonly validatorConfig?: ValidatorConfig;
}

/** Contains endpoint information through which to interact with a blockchain node. */
export interface EndpointInfo {
  /** The assigned URL for the node JSON-RPC API endpoint. */
  readonly jsonRpcApiEndpoint?: string;
  /** The assigned URL for the node WebSockets API endpoint. */
  readonly websocketsApiEndpoint?: string;
}

/** The connection information through which to interact with a blockchain node. */
export interface ConnectionInfo {
  /** The endpoint information through which to interact with a blockchain node. */
  readonly endpointInfo?: EndpointInfo;
  /** A service attachment that exposes a node. */
  readonly serviceAttachment?: string;
}

/** A representation of a blockchain node. */
export interface BlockchainNode {
  /** The blockchain type of the node. */
  readonly blockchainType?: "BLOCKCHAIN_TYPE_UNSPECIFIED" | "ETHEREUM";
  /** The connection information used to interact with a blockchain node. */
  readonly connectionInfo?: ConnectionInfo;
  /** The timestamp at which the blockchain node was first created. */
  readonly createTime?: string;
  /** Ethereum-specific blockchain node details. */
  readonly ethereumDetails?: EthereumDetails;
  /** User-provided key-value pairs. */
  readonly labels?: Record<string, string>;
  /** The fully qualified name of the blockchain node. */
  readonly name?: string;
  /** When true, the node is only accessible via Private Service Connect. */
  readonly privateServiceConnectEnabled?: boolean;
  /** A status representing the state of the node. */
  readonly state?:
    | "STATE_UNSPECIFIED"
    | "CREATING"
    | "DELETING"
    | "RUNNING"
    | "ERROR"
    | "UPDATING"
    | "REPAIRING"
    | "RECONCILING";
  /** The timestamp at which the blockchain node was last updated. */
  readonly updateTime?: string;
}

/** Message for response to listing blockchain nodes. */
export interface ListBlockchainNodesResponse {
  /** The list of nodes. */
  readonly blockchainNodes?: readonly BlockchainNode[];
  /** A token identifying a page of results the server should return. */
  readonly nextPageToken?: string;
  /** Locations that could not be reached. */
  readonly unreachable?: readonly string[];
}
