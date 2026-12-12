/**
 * Public types of the Azure Security Center SDK.
 *
 * The generic shapes are aliases of the shared `@factory/core` definitions so
 * the package only declares its own domain vocabulary.
 */
import type {
  AscClientOptions,
  AscEndpointSpec,
  AscFetchLike,
  AscJsonLimits,
  AscODataParams,
  AscQueryValue,
  AscRequestOptions,
  AscSendOptions,
} from "@factory/core";

/** One OpenAPI operation exposed by this SDK. */
export type EndpointSpec = AscEndpointSpec;

/** Minimal fetch signature the SDK depends on (Web Standard subset). */
export type FetchLike = AscFetchLike;

/** Value accepted as a query-string parameter. */
export type QueryValue = AscQueryValue;

/** Constructor options for the Security Center client. */
export type ClientOptions = AscClientOptions;

/** Per-call options. */
export type RequestOptions = AscRequestOptions;

/** OData query parameters shared by the collection operations. */
export type ODataParams = AscODataParams;

/** Byte/depth budget applied to untrusted JSON payloads. */
export type JsonLimits = AscJsonLimits;

/** Extra request settings used by the transport. */
export type SendOptions = AscSendOptions;

/** JIT network access port rule. */
export interface JitNetworkAccessPortRule {
  readonly allowedSourceAddressPrefix?: string;
  readonly allowedSourceAddressPrefixes?: readonly string[];
  readonly maxRequestAccessDuration?: string;
  readonly number?: number;
  readonly protocol?: string;
}

/** JIT network access policy virtual machine. */
export interface JitNetworkAccessPolicyVirtualMachine {
  readonly id?: string;
  readonly ports?: readonly JitNetworkAccessPortRule[];
}

/** JIT network access policy properties. */
export interface JitNetworkAccessPolicyProperties {
  readonly provisioningState?: string;
  readonly virtualMachines?: readonly JitNetworkAccessPolicyVirtualMachine[];
}

/** JIT network access policy. */
export interface JitNetworkAccessPolicy {
  readonly id?: string;
  readonly name?: string;
  readonly type?: string;
  readonly kind?: string;
  readonly location?: string;
  readonly properties?: JitNetworkAccessPolicyProperties;
}

/** JIT network access policy initiate request body. */
export interface JitNetworkAccessPolicyInitiateRequest {
  readonly virtualMachines?: readonly {
    readonly id?: string;
    readonly ports?: readonly { readonly allowedSourceAddressPrefix?: string; readonly endTimeUtc?: string; readonly number?: number }[];
  }[];
}
