/**
 * Table-driven SDK dispatch used by the benchmark.
 *
 * Every operation is invoked through its real typed client method, so the
 * benchmark measures the same code path the MCP handlers use.
 */

import { OrchidClient } from "../src/client";

const ACCOUNT = { resourceGroupName: "rg", accountName: "acct", body: { location: "eastus2" } };
const FIREWALL = { ...ACCOUNT, firewallRuleName: "rule" };
const TRUSTED = { ...ACCOUNT, trustedIdProviderName: "idp" };
const NETWORK = { ...ACCOUNT, virtualNetworkRuleName: "vnet" };
const LOCATION = { location: "EastUS2", body: { name: "acct" } };

/** One row: a human label and the SDK call it exercises. */
export interface DispatchRow {
  readonly label: string;
  readonly run: (client: OrchidClient) => Promise<unknown>;
}

/** 26 rows, one per OpenAPI operation. */
export const DISPATCH_TABLE: readonly DispatchRow[] = [
  { label: "Operations_List", run: (c) => c.operationsList() },
  { label: "Accounts_List", run: (c) => c.accountsList({ top: 5, count: true }) },
  { label: "Locations_GetCapability", run: (c) => c.locationsGetCapability(LOCATION) },
  { label: "Accounts_CheckNameAvailability", run: (c) => c.accountsCheckNameAvailability(LOCATION) },
  { label: "Locations_GetUsage", run: (c) => c.locationsGetUsage(LOCATION) },
  { label: "Accounts_ListByResourceGroup", run: (c) => c.accountsListByResourceGroup({ resourceGroupName: "rg" }) },
  { label: "Accounts_Delete", run: (c) => c.accountsDelete(ACCOUNT) },
  { label: "Accounts_Get", run: (c) => c.accountsGet(ACCOUNT) },
  { label: "Accounts_Update", run: (c) => c.accountsUpdate(ACCOUNT) },
  { label: "Accounts_Create", run: (c) => c.accountsCreate(ACCOUNT) },
  { label: "Accounts_EnableKeyVault", run: (c) => c.accountsEnableKeyVault(ACCOUNT) },
  { label: "FirewallRules_ListByAccount", run: (c) => c.firewallRulesListByAccount(ACCOUNT) },
  { label: "FirewallRules_Delete", run: (c) => c.firewallRulesDelete(FIREWALL) },
  { label: "FirewallRules_Get", run: (c) => c.firewallRulesGet(FIREWALL) },
  { label: "FirewallRules_Update", run: (c) => c.firewallRulesUpdate(FIREWALL) },
  { label: "FirewallRules_CreateOrUpdate", run: (c) => c.firewallRulesCreateOrUpdate(FIREWALL) },
  { label: "TrustedIdProviders_ListByAccount", run: (c) => c.trustedIdProvidersListByAccount(ACCOUNT) },
  { label: "TrustedIdProviders_Delete", run: (c) => c.trustedIdProvidersDelete(TRUSTED) },
  { label: "TrustedIdProviders_Get", run: (c) => c.trustedIdProvidersGet(TRUSTED) },
  { label: "TrustedIdProviders_Update", run: (c) => c.trustedIdProvidersUpdate(TRUSTED) },
  { label: "TrustedIdProviders_CreateOrUpdate", run: (c) => c.trustedIdProvidersCreateOrUpdate(TRUSTED) },
  { label: "VirtualNetworkRules_ListByAccount", run: (c) => c.virtualNetworkRulesListByAccount(ACCOUNT) },
  { label: "VirtualNetworkRules_Delete", run: (c) => c.virtualNetworkRulesDelete(NETWORK) },
  { label: "VirtualNetworkRules_Get", run: (c) => c.virtualNetworkRulesGet(NETWORK) },
  { label: "VirtualNetworkRules_Update", run: (c) => c.virtualNetworkRulesUpdate(NETWORK) },
  { label: "VirtualNetworkRules_CreateOrUpdate", run: (c) => c.virtualNetworkRulesCreateOrUpdate(NETWORK) },
];
