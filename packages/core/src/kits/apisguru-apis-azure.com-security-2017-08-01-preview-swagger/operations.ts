/**
 * Typed operation methods of the Security Center SDK.
 *
 * Each method is one row of the endpoint table; the implementation is a single
 * generic loop, so the package never hand-writes one method per endpoint.
 */
import type { SecurityCenterCore } from "./client-core";
import type {
  AdvancedThreatProtectionSetting,
  AutoProvisioningSetting,
  AutoProvisioningSettingList,
  Compliance,
  ComplianceList,
  InformationProtectionPolicy,
  InformationProtectionPolicyList,
  InformationProtectionPolicyName,
  Pricing,
  PricingList,
  RequestOptions,
  SecurityContact,
  SecurityContactList,
  Setting,
  SettingName,
  SettingsList,
  WorkspaceSetting,
  WorkspaceSettingList,
} from "./types";

/** Every operation of the Security Center API as a typed method. */
export interface SecurityCenterOperations {
  listAutoProvisioningSettings(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<AutoProvisioningSettingList>;
  getAutoProvisioningSetting(
    subscriptionId: string,
    settingName: string,
    options?: RequestOptions
  ): Promise<AutoProvisioningSetting>;
  createAutoProvisioningSetting(
    subscriptionId: string,
    settingName: string,
    body: AutoProvisioningSetting,
    options?: RequestOptions
  ): Promise<AutoProvisioningSetting>;
  listPricings(subscriptionId: string, options?: RequestOptions): Promise<PricingList>;
  getSubscriptionPricing(
    subscriptionId: string,
    pricingName: string,
    options?: RequestOptions
  ): Promise<Pricing>;
  updateSubscriptionPricing(
    subscriptionId: string,
    pricingName: string,
    body: Pricing,
    options?: RequestOptions
  ): Promise<Pricing>;
  listSecurityContacts(subscriptionId: string, options?: RequestOptions): Promise<SecurityContactList>;
  deleteSecurityContact(
    subscriptionId: string,
    securityContactName: string,
    options?: RequestOptions
  ): Promise<void>;
  getSecurityContact(
    subscriptionId: string,
    securityContactName: string,
    options?: RequestOptions
  ): Promise<SecurityContact>;
  updateSecurityContact(
    subscriptionId: string,
    securityContactName: string,
    body: SecurityContact,
    options?: RequestOptions
  ): Promise<SecurityContact>;
  createSecurityContact(
    subscriptionId: string,
    securityContactName: string,
    body: SecurityContact,
    options?: RequestOptions
  ): Promise<SecurityContact>;
  listSettings(subscriptionId: string, options?: RequestOptions): Promise<SettingsList>;
  getSetting(
    subscriptionId: string,
    settingName: SettingName,
    options?: RequestOptions
  ): Promise<Setting>;
  updateSetting(
    subscriptionId: string,
    settingName: SettingName,
    body: Setting,
    options?: RequestOptions
  ): Promise<Setting>;
  listWorkspaceSettings(
    subscriptionId: string,
    options?: RequestOptions
  ): Promise<WorkspaceSettingList>;
  deleteWorkspaceSetting(
    subscriptionId: string,
    workspaceSettingName: string,
    options?: RequestOptions
  ): Promise<void>;
  getWorkspaceSetting(
    subscriptionId: string,
    workspaceSettingName: string,
    options?: RequestOptions
  ): Promise<WorkspaceSetting>;
  updateWorkspaceSetting(
    subscriptionId: string,
    workspaceSettingName: string,
    body: WorkspaceSetting,
    options?: RequestOptions
  ): Promise<WorkspaceSetting>;
  createWorkspaceSetting(
    subscriptionId: string,
    workspaceSettingName: string,
    body: WorkspaceSetting,
    options?: RequestOptions
  ): Promise<WorkspaceSetting>;
  listPricingsByResourceGroup(
    subscriptionId: string,
    resourceGroupName: string,
    options?: RequestOptions
  ): Promise<PricingList>;
  getResourceGroupPricing(
    subscriptionId: string,
    resourceGroupName: string,
    pricingName: string,
    options?: RequestOptions
  ): Promise<Pricing>;
  createOrUpdateResourceGroupPricing(
    subscriptionId: string,
    resourceGroupName: string,
    pricingName: string,
    body: Pricing,
    options?: RequestOptions
  ): Promise<Pricing>;
  getAdvancedThreatProtection(
    resourceId: string,
    settingName: string,
    options?: RequestOptions
  ): Promise<AdvancedThreatProtectionSetting>;
  createAdvancedThreatProtection(
    resourceId: string,
    settingName: string,
    body: AdvancedThreatProtectionSetting,
    options?: RequestOptions
  ): Promise<AdvancedThreatProtectionSetting>;
  listCompliances(scope: string, options?: RequestOptions): Promise<ComplianceList>;
  getCompliance(
    scope: string,
    complianceName: string,
    options?: RequestOptions
  ): Promise<Compliance>;
  listInformationProtectionPolicies(
    scope: string,
    options?: RequestOptions
  ): Promise<InformationProtectionPolicyList>;
  getInformationProtectionPolicy(
    scope: string,
    informationProtectionPolicyName: InformationProtectionPolicyName,
    options?: RequestOptions
  ): Promise<InformationProtectionPolicy>;
  createOrUpdateInformationProtectionPolicy(
    scope: string,
    informationProtectionPolicyName: InformationProtectionPolicyName,
    body: InformationProtectionPolicy,
    options?: RequestOptions
  ): Promise<InformationProtectionPolicy>;
}

/** One generated method: its public name, HTTP method and path template. */
interface OperationRow {
  readonly name: keyof SecurityCenterOperations;
  readonly method: string;
  readonly template: string;
}

const OPERATIONS: readonly OperationRow[] = [
  {
    name: "listAutoProvisioningSettings",
    method: "GET",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings",
  },
  {
    name: "getAutoProvisioningSetting",
    method: "GET",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
  },
  {
    name: "createAutoProvisioningSetting",
    method: "PUT",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/autoProvisioningSettings/{settingName}",
  },
  {
    name: "listPricings",
    method: "GET",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings",
  },
  {
    name: "getSubscriptionPricing",
    method: "GET",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
  },
  {
    name: "updateSubscriptionPricing",
    method: "PUT",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/pricings/{pricingName}",
  },
  {
    name: "listSecurityContacts",
    method: "GET",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts",
  },
  {
    name: "deleteSecurityContact",
    method: "DELETE",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
  },
  {
    name: "getSecurityContact",
    method: "GET",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
  },
  {
    name: "updateSecurityContact",
    method: "PATCH",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
  },
  {
    name: "createSecurityContact",
    method: "PUT",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/securityContacts/{securityContactName}",
  },
  {
    name: "listSettings",
    method: "GET",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings",
  },
  {
    name: "getSetting",
    method: "GET",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}",
  },
  {
    name: "updateSetting",
    method: "PUT",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/settings/{settingName}",
  },
  {
    name: "listWorkspaceSettings",
    method: "GET",
    template: "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings",
  },
  {
    name: "deleteWorkspaceSetting",
    method: "DELETE",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
  },
  {
    name: "getWorkspaceSetting",
    method: "GET",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
  },
  {
    name: "updateWorkspaceSetting",
    method: "PATCH",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
  },
  {
    name: "createWorkspaceSetting",
    method: "PUT",
    template:
      "/subscriptions/{subscriptionId}/providers/Microsoft.Security/workspaceSettings/{workspaceSettingName}",
  },
  {
    name: "listPricingsByResourceGroup",
    method: "GET",
    template:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings",
  },
  {
    name: "getResourceGroupPricing",
    method: "GET",
    template:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
  },
  {
    name: "createOrUpdateResourceGroupPricing",
    method: "PUT",
    template:
      "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Security/pricings/{pricingName}",
  },
  {
    name: "getAdvancedThreatProtection",
    method: "GET",
    template: "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
  },
  {
    name: "createAdvancedThreatProtection",
    method: "PUT",
    template: "/{resourceId}/providers/Microsoft.Security/advancedThreatProtectionSettings/{settingName}",
  },
  {
    name: "listCompliances",
    method: "GET",
    template: "/{scope}/providers/Microsoft.Security/compliances",
  },
  {
    name: "getCompliance",
    method: "GET",
    template: "/{scope}/providers/Microsoft.Security/compliances/{complianceName}",
  },
  {
    name: "listInformationProtectionPolicies",
    method: "GET",
    template: "/{scope}/providers/Microsoft.Security/informationProtectionPolicies",
  },
  {
    name: "getInformationProtectionPolicy",
    method: "GET",
    template:
      "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
  },
  {
    name: "createOrUpdateInformationProtectionPolicy",
    method: "PUT",
    template:
      "/{scope}/providers/Microsoft.Security/informationProtectionPolicies/{informationProtectionPolicyName}",
  },
];

/** Path parameter names of a template, in order. */
function pathKeys(template: string): readonly string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
}

/**
 * Install every operation as a method on a client instance.
 *
 * Argument order is: path parameters in template order, then the JSON body for
 * `PUT`/`PATCH`, then the per-call options.
 */
export function installOperations(client: SecurityCenterCore): void {
  const target = client as unknown as Record<string, unknown>;
  for (const row of OPERATIONS) {
    const keys = pathKeys(row.template);
    const takesBody = row.method === "PUT" || row.method === "PATCH";
    target[row.name] = async (...args: unknown[]): Promise<unknown> => {
      const params: Record<string, string | undefined> = {};
      keys.forEach((key, index) => {
        const value = args[index];
        params[key] = value === undefined ? undefined : String(value);
      });
      let at = keys.length;
      let body: unknown;
      if (takesBody) {
        body = args[at];
        at += 1;
      }
      const options = (args[at] ?? {}) as RequestOptions;
      return client.call(row.method, row.template, params, { body, signal: options.signal });
    };
  }
}
