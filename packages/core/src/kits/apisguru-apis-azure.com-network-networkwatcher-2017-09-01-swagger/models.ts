/**
 * Response and helper models of the Azure Network Watcher management API SDK.
 *
 * Second half of the type vocabulary: troubleshooting, security group views,
 * topology, client options and the error type. Type-only apart from
 * {@link ApiError}, so it costs almost nothing at runtime.
 */
import type { FetchLike } from "./types";

/** Recommended actions based on discovered issues. */
export interface TroubleshootingRecommendedActions {
  readonly actionId?: string;
  readonly actionText?: string;
  readonly actionUri?: string;
  readonly actionUriText?: string;
}

/** Information gained from troubleshooting of a specified resource. */
export interface TroubleshootingDetails {
  readonly detail?: string;
  readonly id?: string;
  readonly reasonType?: string;
  readonly recommendedActions?: readonly TroubleshootingRecommendedActions[];
  readonly summary?: string;
}

/** Troubleshooting information gained from a specified resource. */
export interface TroubleshootingResult {
  readonly code?: string;
  readonly endTime?: string;
  readonly results?: readonly TroubleshootingDetails[];
  readonly startTime?: string;
}

/** Security rules associated with a network interface or subnet. */
export interface SecurityRuleAssociation {
  readonly id?: string;
  readonly securityRules?: readonly Readonly<Record<string, unknown>>[];
}

/** Network interface and all its associated security rules. */
export interface SecurityGroupNetworkInterface {
  readonly id?: string;
  readonly securityRuleAssociations?: {
    readonly defaultSecurityRules?: readonly Readonly<Record<string, unknown>>[];
    readonly effectiveSecurityRules?: readonly Readonly<Record<string, unknown>>[];
    readonly networkInterfaceAssociation?: SecurityRuleAssociation;
    readonly subnetAssociation?: SecurityRuleAssociation;
  };
}

/** The information about security rules applied to the specified VM. */
export interface SecurityGroupViewResult {
  readonly networkInterfaces?: readonly SecurityGroupNetworkInterface[];
}

/** Association of a child resource with its parent. */
export interface TopologyAssociation {
  readonly associationType?: "Associated" | "Contains";
  readonly name?: string;
  readonly resourceId?: string;
}

/** Network resource topology information. */
export interface TopologyResource {
  readonly associations?: readonly TopologyAssociation[];
  readonly id?: string;
  readonly location?: string;
  readonly name?: string;
}

/** Topology of the specified resource group. */
export interface Topology {
  readonly createdDateTime?: string;
  readonly id?: string;
  readonly lastModified?: string;
  readonly resources?: readonly TopologyResource[];
}

/** Parameters that define the representation of topology. */
export interface TopologyParameters {
  readonly targetResourceGroupName: string;
}

/** Storage location provided for troubleshooting. */
export interface TroubleshootingProperties {
  readonly storageId: string;
  readonly storagePath: string;
}

/** Parameters that define the resource to troubleshoot. */
export interface TroubleshootingParameters {
  readonly properties: TroubleshootingProperties;
  readonly targetResourceId: string;
}

/** Constructor options for {@link NetworkWatcherClient}. */
export interface ClientOptions {
  /** API root, defaults to `https://management.azure.com`. */
  baseUrl?: string;
  /** `api-version` query value, defaults to `2017-09-01`. */
  apiVersion?: string;
  /** OAuth2 bearer token sent as `Authorization: Bearer <token>`. */
  token?: string;
  /** Single-flight OAuth token supplier used instead of a static token. */
  tokenProvider?: () => string | Promise<string>;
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
