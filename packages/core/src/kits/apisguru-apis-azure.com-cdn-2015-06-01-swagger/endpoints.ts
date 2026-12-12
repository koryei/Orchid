/**
 * Path templates and the full route table of the Azure CDN Management API,
 * exactly as declared by the OpenAPI document.
 */
import type { EndpointSpec } from "./api-params";

const CDN = "/providers/Microsoft.Cdn";
const SUBSCRIPTION = "/subscriptions/{subscriptionId}";
const RESOURCE_GROUP = `${SUBSCRIPTION}/resourceGroups/{resourceGroupName}`;
const PROFILES = `${RESOURCE_GROUP}${CDN}/profiles`;
const PROFILE = `${PROFILES}/{profileName}`;
const ENDPOINTS = `${PROFILE}/endpoints`;
const ENDPOINT = `${ENDPOINTS}/{endpointName}`;
const CUSTOM_DOMAINS = `${ENDPOINT}/customDomains`;
const CUSTOM_DOMAIN = `${CUSTOM_DOMAINS}/{customDomainName}`;
const ORIGINS = `${ENDPOINT}/origins`;
const ORIGIN = `${ORIGINS}/{originName}`;

/** `[method, path, method name]` for every operation of the OpenAPI document. */
export const ROUTES: readonly (readonly [string, string, string])[] = [
  ["POST", `${CDN}/checkNameAvailability`, "nameAvailabilityCheckNameAvailability"],
  ["GET", `${CDN}/operations`, "operationsList"],
  ["GET", `${SUBSCRIPTION}${CDN}/profiles`, "profilesListBySubscriptionId"],
  ["GET", PROFILES, "profilesListByResourceGroup"],
  ["DELETE", PROFILE, "profilesDeleteIfExists"],
  ["GET", PROFILE, "profilesGet"],
  ["PATCH", PROFILE, "profilesUpdate"],
  ["PUT", PROFILE, "profilesCreate"],
  ["GET", ENDPOINTS, "endpointsListByProfile"],
  ["DELETE", ENDPOINT, "endpointsDeleteIfExists"],
  ["GET", ENDPOINT, "endpointsGet"],
  ["PATCH", ENDPOINT, "endpointsUpdate"],
  ["PUT", ENDPOINT, "endpointsCreate"],
  ["GET", CUSTOM_DOMAINS, "customDomainsListByEndpoint"],
  ["DELETE", CUSTOM_DOMAIN, "customDomainsDeleteIfExists"],
  ["GET", CUSTOM_DOMAIN, "customDomainsGet"],
  ["PATCH", CUSTOM_DOMAIN, "customDomainsUpdate"],
  ["PUT", CUSTOM_DOMAIN, "customDomainsCreate"],
  ["POST", `${ENDPOINT}/load`, "endpointsLoadContent"],
  ["GET", ORIGINS, "originsListByEndpoint"],
  ["DELETE", ORIGIN, "originsDeleteIfExists"],
  ["GET", ORIGIN, "originsGet"],
  ["PATCH", ORIGIN, "originsUpdate"],
  ["PUT", ORIGIN, "originsCreate"],
  ["POST", `${ENDPOINT}/purge`, "endpointsPurgeContent"],
  ["POST", `${ENDPOINT}/start`, "endpointsStart"],
  ["POST", `${ENDPOINT}/stop`, "endpointsStop"],
  ["POST", `${ENDPOINT}/validateCustomDomain`, "endpointsValidateCustomDomain"],
  ["POST", `${PROFILE}/generateSsoUri`, "profilesGenerateSsoUri"],
];

/** 100% of the operations defined in the OpenAPI document (29 operations). */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map(([method, path, operationId]) => ({
  method,
  path,
  operationId,
}));
