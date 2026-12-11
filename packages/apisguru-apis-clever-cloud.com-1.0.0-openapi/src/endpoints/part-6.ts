import type { EndpointRow } from "./types";

/** Vendor, v2, v3 (logs) and v4 (addon providers, network groups) operations. */
export const rowsPart6: readonly EndpointRow[] = [
  ["/vendor//addons", "POST"],
  ["/vendor//apps/{addonId}/logscollector", "GET"],
  ["/vendor/apps", "GET"],
  ["/vendor/apps/{addonId}", "GET PUT"],
  ["/vendor/apps/{addonId}/consumptions", "POST"],
  ["/vendor/apps/{addonId}/migration_callback", "PUT"],
  ["/v2/providers/addon-matomo/resources", "POST"],
  ["/v2/providers/addon-matomo/resources/{matomoId}", "DELETE"],
  ["/v3/logs/{appId}", "GET"],
  ["/v3/logs/{appId}/drains", "GET POST"],
  ["/v3/logs/{appId}/drains/:idOrUrl", "DELETE GET"],
  ["/v3/logs/{appId}/logs-chunked", "GET"],
  ["/v3/logs/{appId}/logs-socket", "GET"],
  ["/v4/addon-providers/addon-matomo/addons/{matomoId}", "GET"],
  ["/v4/addon-providers/addon-matomo/token/validate", "GET"],
  ["/v4/addon-providers/config-provider/addons/{configurationProviderId}", "GET"],
  ["/v4/addon-providers/config-provider/addons/{configurationProviderId}/env", "GET PUT"],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups", "GET POST"],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}", "DELETE GET"],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/external-peers", "POST"],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/external-peers/{peerId}", "DELETE"],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/members", "GET POST"],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/members/{memberId}", "DELETE GET"],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/peers", "GET"],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/peers/{peerId}", "DELETE GET"],
  [
    "/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/peers/{peerId}/wireguard/configuration",
    "GET",
  ],
  [
    "/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/peers/{peerId}/wireguard/configuration/stream",
    "GET",
  ],
  ["/v4/networkgroups/organisations/{ownerId}/networkgroups/{networkGroupId}/stream", "GET"],
];
