export const SUB_ID = "subid";
export const LOCATION = "westus";

export const USAGES_TEMPLATE = "/subscriptions/{subscriptionId}/providers/Microsoft.Network/locations/{location}/usages";
export const USAGES_PATH = `/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/${LOCATION}/usages`;

export const VIRTUAL_NETWORKS_USAGE = {
  currentValue: 8,
  id: `/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/${LOCATION}/usages/VirtualNetworks`,
  limit: 50,
  name: { localizedValue: "Virtual Networks", value: "VirtualNetworks" },
  unit: "Count",
};

export const PUBLIC_IP_USAGE = {
  currentValue: 48,
  id: `/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/${LOCATION}/usages/PublicIPAddresses`,
  limit: 60,
  name: { localizedValue: "Public IP Addresses", value: "PublicIPAddresses" },
  unit: "Count",
};

export const NETWORK_WATCHERS_USAGE = {
  currentValue: 1,
  id: `/subscriptions/${SUB_ID}/providers/Microsoft.Network/locations/${LOCATION}/usages/NetworkWatchers`,
  limit: 1,
  name: { localizedValue: "Network Watchers", value: "NetworkWatchers" },
  unit: "Count",
};

export const USAGES_PAGE_ONE = {
  value: [VIRTUAL_NETWORKS_USAGE, PUBLIC_IP_USAGE],
  nextLink: `https://management.azure.com${USAGES_PATH}?api-version=2017-11-01&$skiptoken=page2`,
};

export const USAGES_PAGE_TWO = {
  value: [NETWORK_WATCHERS_USAGE],
};
