import type { EndpointRow } from "./types";

/**
 * Operations 22-36 of the Conjur OpenAPI document: server info, policies,
 * public keys, remote health, resources, roles, secrets, whoami and
 * authenticator enablement.
 */
export const ENDPOINTS_PART_2: readonly EndpointRow[] = [
  ["GET", "/info", "info", "Basic information about the Conjur Enterprise server"],
  ["PATCH", "/policies/{account}/policy/{identifier}", "updatePolicy", "Modifies an existing Conjur policy"],
  ["POST", "/policies/{account}/policy/{identifier}", "loadPolicy", "Adds data to the existing Conjur policy"],
  ["PUT", "/policies/{account}/policy/{identifier}", "replacePolicy", "Loads or replaces a Conjur policy document"],
  ["GET", "/public_keys/{account}/{kind}/{identifier}", "showPublicKeys", "Shows all public keys for a resource"],
  ["GET", "/remote_health/{remote}", "remoteHealth", "Health info about a given Conjur Enterprise server"],
  ["GET", "/resources", "showResourcesForAllAccounts", "Lists resources within an organization account"],
  ["GET", "/resources/{account}", "showResourcesForAccount", "Lists resources within an organization account"],
  ["GET", "/resources/{account}/{kind}", "showResourcesForKind", "Lists resources of the same kind within an account"],
  ["GET", "/resources/{account}/{kind}/{identifier}", "showResource", "Shows a description of a single resource"],
  ["DELETE", "/roles/{account}/{kind}/{identifier}", "removeMemberFromRole", "Deletes an existing role membership"],
  ["GET", "/roles/{account}/{kind}/{identifier}", "showRole", "Get role information"],
  ["POST", "/roles/{account}/{kind}/{identifier}", "addMemberToRole", "Update or modify an existing role membership"],
  ["GET", "/secrets", "getSecrets", "Fetch multiple secrets"],
  ["GET", "/secrets/{account}/{kind}/{identifier}", "getSecret", "Fetches the value of a secret from the specified Secret"],
  ["POST", "/secrets/{account}/{kind}/{identifier}", "createSecret", "Creates a secret value within the specified variable"],
  ["GET", "/whoami", "whoAmI", "Provides information about the client making an API request"],
  ["PATCH", "/{authenticator}/{account}", "enableAuthenticator", "Enables or disables authenticator defined without service_id"],
  ["PATCH", "/{authenticator}/{service_id}/{account}", "enableAuthenticatorInstance", "Enables or disables authenticator service instances"],
  ["GET", "/{authenticator}/{service_id}/{account}/status", "getServiceAuthenticatorStatus", "Details whether an authentication service has been configured properly"],
];
