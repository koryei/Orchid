/**
 * The operation table of the Azure CDN Management API: one compact row per
 * OpenAPI operation, expanded through a scope-letter prefix map.
 */
import type { EndpointSpec } from "./api-params";

const CORE = "/providers/Microsoft.Cdn";
const SUB = `/subscriptions/{subscriptionId}${CORE}`;
const RG = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}";
const PROFILE = `${RG}${CORE}/profiles/{profileName}`;
const ENDPOINT = `${PROFILE}/endpoints/{endpointName}`;

/** Scope letter -> ARM path prefix, so each route row repeats no prefix text. */
const SCOPES: Readonly<Record<string, string>> = {
  "@": CORE,
  $: SUB,
  g: `${RG}${CORE}`,
  p: PROFILE,
  e: ENDPOINT,
  c: `${ENDPOINT}/customDomains/{customDomainName}`,
  o: `${ENDPOINT}/origins/{originName}`,
};

/**
 * Compact `METHOD scope [suffix] operationId` table. The scope letter is
 * expanded through {@link SCOPES}; a row with three fields addresses the
 * resource itself.
 */
const ROUTE_TABLE = `POST @ /checkNameAvailability CheckNameAvailability
GET @ /edgenodes EdgeNodes_List
GET @ /operations Operations_List
POST $ /checkNameAvailability CheckNameAvailabilityWithSubscription
POST $ /checkResourceUsage ResourceUsage_List
GET $ /profiles Profiles_List
POST $ /validateProbe ValidateProbe
GET g /profiles Profiles_ListByResourceGroup
DELETE p Profiles_Delete
GET p Profiles_Get
PATCH p Profiles_Update
PUT p Profiles_Create
POST p /checkResourceUsage Profiles_ListResourceUsage
GET p /endpoints Endpoints_ListByProfile
POST p /generateSsoUri Profiles_GenerateSsoUri
POST p /getSupportedOptimizationTypes Profiles_ListSupportedOptimizationTypes
DELETE e Endpoints_Delete
GET e Endpoints_Get
PATCH e Endpoints_Update
PUT e Endpoints_Create
POST e /checkResourceUsage Endpoints_ListResourceUsage
GET e /customDomains CustomDomains_ListByEndpoint
POST e /load Endpoints_LoadContent
GET e /origins Origins_ListByEndpoint
POST e /purge Endpoints_PurgeContent
POST e /start Endpoints_Start
POST e /stop Endpoints_Stop
POST e /validateCustomDomain Endpoints_ValidateCustomDomain
DELETE c CustomDomains_Delete
GET c CustomDomains_Get
PUT c CustomDomains_Create
POST c /disableCustomHttps CustomDomains_DisableCustomHttps
POST c /enableCustomHttps CustomDomains_EnableCustomHttps
GET o Origins_Get
PATCH o Origins_Update`;

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTE_TABLE.split("\n").map((row) => {
  const [method = "", scope = "@", first = "", second = ""] = row.split(" ");
  return {
    method,
    path: (SCOPES[scope] ?? "") + (second ? first : ""),
    operationId: second || first,
  };
});

/** HTTP methods that carry a JSON request body. */
export const BODY_METHODS: ReadonlySet<string> = new Set(["POST", "PUT", "PATCH"]);
