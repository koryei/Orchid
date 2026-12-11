import type { EndpointRow } from "./types";

/** Organisation root, addon-provider and addon operations. */
export const rowsPart2: readonly EndpointRow[] = [
  ["/organisations", "GET POST"],
  ["/organisations/{id}", "DELETE GET PUT"],
  ["/organisations/{id}/addonproviders", "GET POST"],
  ["/organisations/{id}/addonproviders/{providerId}", "DELETE GET PUT"],
  ["/organisations/{id}/addonproviders/{providerId}/features", "GET POST"],
  ["/organisations/{id}/addonproviders/{providerId}/features/{featureId}", "DELETE"],
  ["/organisations/{id}/addonproviders/{providerId}/plans", "GET POST"],
  ["/organisations/{id}/addonproviders/{providerId}/plans/{planId}", "DELETE GET PUT"],
  ["/organisations/{id}/addonproviders/{providerId}/plans/{planId}/features/{featureName}", "DELETE PUT"],
  ["/organisations/{id}/addonproviders/{providerId}/sso", "GET"],
  ["/organisations/{id}/addonproviders/{providerId}/tags", "GET"],
  ["/organisations/{id}/addonproviders/{providerId}/testers", "POST"],
  ["/organisations/{id}/addons", "GET POST"],
  ["/organisations/{id}/addons/preorders", "POST"],
  ["/organisations/{id}/addons/{addonId}", "DELETE GET PUT"],
  ["/organisations/{id}/addons/{addonId}/applications", "GET"],
  ["/organisations/{id}/addons/{addonId}/env", "GET"],
  ["/organisations/{id}/addons/{addonId}/instances", "GET"],
  ["/organisations/{id}/addons/{addonId}/instances/{instanceId}", "GET"],
  ["/organisations/{id}/addons/{addonId}/migrations", "GET POST"],
  ["/organisations/{id}/addons/{addonId}/migrations/{migrationId}", "GET"],
  ["/organisations/{id}/addons/{addonId}/sso", "GET"],
  ["/organisations/{id}/addons/{addonId}/tags", "GET"],
  ["/organisations/{id}/addons/{addonId}/tags/{tag}", "DELETE PUT"],
];
