/** Shared fixture data for the server DNS aliases test suite. */

export const SUB_ID = "00000000-1111-2222-3333-444444444444";
export const RESOURCE_GROUP = "Default";
export const SERVER_NAME = "dns-alias-server";
export const DNS_ALIAS_NAME = "dns-alias-name-1";
export const OLD_ALIAS_ID =
  "/subscriptions/00000000-1111-2222-3333-444444444444/resourceGroups/Default/providers/Microsoft.Sql/servers/dns-alias-old-server/dnsAliases/dns-alias-name-1";

/** Path templates exactly as declared by the OpenAPI document. */
export const SERVER_TEMPLATE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Sql/servers/{serverName}";
export const ALIASES_TEMPLATE = `${SERVER_TEMPLATE}/dnsAliases`;
export const ALIAS_TEMPLATE = `${ALIASES_TEMPLATE}/{dnsAliasName}`;
export const ACQUIRE_TEMPLATE = `${ALIAS_TEMPLATE}/acquire`;

/** Concrete paths resolved with the fixture parameters. */
export const SERVER_PATH = `/subscriptions/${SUB_ID}/resourceGroups/${RESOURCE_GROUP}/providers/Microsoft.Sql/servers/${SERVER_NAME}`;
export const ALIASES_PATH = `${SERVER_PATH}/dnsAliases`;
export const ALIAS_PATH = `${ALIASES_PATH}/${DNS_ALIAS_NAME}`;
export const ACQUIRE_PATH = `${ALIAS_PATH}/acquire`;

export const ALIAS = {
  id: ALIAS_PATH,
  name: DNS_ALIAS_NAME,
  type: "Microsoft.Sql/servers/dnsAliases",
  properties: { azureDnsRecord: "dns-alias-name-1.database.windows.net" },
} as const;

export const ALIAS_LIST = {
  value: [
    {
      id: `${ALIASES_PATH}/dns-alias-1`,
      name: "server-dns-alias-1",
      type: "Microsoft.Sql/servers/dnsAliases",
      properties: { azureDnsRecord: "dns-alias-1.database.windows.net" },
    },
    {
      id: `${ALIASES_PATH}/dns-alias-2`,
      name: "server-dns-alias-2",
      type: "Microsoft.Sql/servers/dnsAliases",
      properties: { azureDnsRecord: "dns-alias-2.database.windows.net" },
    },
  ],
} as const;
