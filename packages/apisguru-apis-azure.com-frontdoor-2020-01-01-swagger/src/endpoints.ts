/**
 * Compact route table: one row per OpenAPI operation. Every exported manifest
 * is derived from it, so the table stays the single source of truth.
 */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const SUB = "/subscriptions/{subscriptionId}";
const RG = "/resourceGroups/{resourceGroupName}";
const NET = "/providers/Microsoft.Network";
const DOORS = `${SUB}${RG}${NET}/frontDoors/{frontDoorName}`;
const FE = `${DOORS}/frontendEndpoints/{frontendEndpointName}`;
const RE = `${DOORS}/rulesEngines/{rulesEngineName}`;

/** 100% of the operations defined in the OpenAPI document. */
export const ROUTES: readonly Route[] = [
  { method: "POST", path: `${NET}/checkFrontDoorNameAvailability`, operationId: "CheckFrontDoorNameAvailability" },
  {
    method: "POST",
    path: `${SUB}${NET}/checkFrontDoorNameAvailability`,
    operationId: "CheckFrontDoorNameAvailabilityWithSubscription",
  },
  { method: "GET", path: `${SUB}${NET}/frontDoors`, operationId: "FrontDoors_List" },
  { method: "GET", path: `${SUB}${RG}${NET}/frontDoors`, operationId: "FrontDoors_ListByResourceGroup" },
  { method: "DELETE", path: DOORS, operationId: "FrontDoors_Delete" },
  { method: "GET", path: DOORS, operationId: "FrontDoors_Get" },
  { method: "PUT", path: DOORS, operationId: "FrontDoors_CreateOrUpdate" },
  { method: "GET", path: `${DOORS}/frontendEndpoints`, operationId: "FrontendEndpoints_ListByFrontDoor" },
  { method: "GET", path: FE, operationId: "FrontendEndpoints_Get" },
  { method: "POST", path: `${FE}/disableHttps`, operationId: "FrontendEndpoints_DisableHttps" },
  { method: "POST", path: `${FE}/enableHttps`, operationId: "FrontendEndpoints_EnableHttps" },
  { method: "POST", path: `${DOORS}/purge`, operationId: "Endpoints_PurgeContent" },
  { method: "GET", path: `${DOORS}/rulesEngines`, operationId: "RulesEngines_ListByFrontDoor" },
  { method: "DELETE", path: RE, operationId: "RulesEngines_Delete" },
  { method: "GET", path: RE, operationId: "RulesEngines_Get" },
  { method: "PUT", path: RE, operationId: "RulesEngines_CreateOrUpdate" },
  { method: "POST", path: `${DOORS}/validateCustomDomain`, operationId: "FrontDoors_ValidateCustomDomain" },
];

/** Path parameter names of a route template, in order of appearance. */
export function pathParams(path: string): string[] {
  return path
    .split("/")
    .filter((part) => part.length > 2 && part.startsWith("{") && part.endsWith("}"))
    .map((part) => part.slice(1, -1));
}

/** Resolve a route template, delegating each parameter to `resolve`. */
export function expand(path: string, resolve: (name: string) => string | undefined): string {
  return path.replace(/\{([^}]+)\}/g, (_match, name: string) => {
    const value = resolve(name);
    if (!value) {
      throw new Error(`Missing required path parameter: ${name}`);
    }
    return value;
  });
}
