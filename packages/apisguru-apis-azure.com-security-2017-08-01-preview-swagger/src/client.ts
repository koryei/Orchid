/**
 * Zero-dependency TypeScript SDK for the Azure Security Center API
 * (`apisguru-apis-azure.com-security-2017-08-01-preview-swagger`).
 *
 * The transport, the path/header hardening, the endpoint table and the typed
 * operation table live in `@factory/core`; this package binds them to the
 * Security Center client.
 */
import {
  SecurityCenterCore,
} from "@factory/core/kits/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/client-core";
import { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/endpoints";
import { ApiError } from "@factory/core/kits/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/errors";
import {
  installOperations,
  type SecurityCenterOperations,
} from "@factory/core/kits/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/operations";
import type {
  ClientOptions,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/types";

export { ApiError, SDK_ENDPOINTS };

export type {
  AdvancedThreatProtectionProperties,
  AdvancedThreatProtectionSetting,
  AutoProvisioningSetting,
  AutoProvisioningSettingList,
  AutoProvisioningSettingProperties,
  AzureResource,
  ClientOptions,
  CloudError,
  CloudErrorBody,
  Compliance,
  ComplianceList,
  ComplianceProperties,
  ComplianceSegment,
  EndpointSpec,
  FetchLike,
  InformationProtectionKeyword,
  InformationProtectionPolicy,
  InformationProtectionPolicyList,
  InformationProtectionPolicyName,
  InformationProtectionPolicyProperties,
  InformationType,
  Pricing,
  PricingList,
  PricingProperties,
  QueryValue,
  RequestOptions,
  SecurityContact,
  SecurityContactList,
  SecurityContactProperties,
  SensitivityLabel,
  Setting,
  SettingKind,
  SettingName,
  SettingProperties,
  SettingsList,
  TokenProvider,
  WorkspaceSetting,
  WorkspaceSettingList,
  WorkspaceSettingProperties,
} from "@factory/core/kits/apisguru-apis-azure.com-security-2017-08-01-preview-swagger/types";

/** Typed client for the Azure Security Center management API. */
export interface SecurityCenterClient extends SecurityCenterOperations {}

/**
 * Typed client for the Azure Security Center management API.
 *
 * @example
 * const client = new SecurityCenterClient({ token: process.env.AZURE_TOKEN });
 * const pricings = await client.listPricings(subscriptionId);
 */
export class SecurityCenterClient extends SecurityCenterCore {
  constructor(options: ClientOptions = {}) {
    super(options);
    installOperations(this);
  }
}

/** Convenience factory mirroring `new SecurityCenterClient(options)`. */
export function createClient(options: ClientOptions = {}): SecurityCenterClient {
  return new SecurityCenterClient(options);
}

/** Per-call options accepted by every generated method. */
export type CallOptions = RequestOptions;
