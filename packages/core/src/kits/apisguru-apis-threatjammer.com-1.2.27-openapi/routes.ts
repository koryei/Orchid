/**
 * The endpoint manifest of the ThreatJammer.com User API.
 *
 * Every `(METHOD, path)` pair lives in one compact string, one route per line,
 * so the manifest costs a few hundred gzipped bytes instead of ~97 object
 * literals. `SDK_ENDPOINTS` is derived from it.
 */
import type { EndpointSpec } from "./types";

/** Every operation of the OpenAPI document, one `METHOD path` row per line. */
export const ROUTES = `POST /v1/allowlist/private
GET /v1/allowlist/private/all
GET /v1/allowlist/private/all/{resource_type}
GET /v1/allowlist/private/ip/{address}
DELETE /v1/allowlist/private/{allowlist_id}
GET /v1/allowlist/private/{allowlist_id}
PUT /v1/allowlist/private/{allowlist_id}
DELETE /v1/allowlist/private/{allowlist_id}/content
GET /v1/allowlist/private/{allowlist_id}/content
PUT /v1/allowlist/private/{allowlist_id}/content
PUT /v1/allowlist/private/{allowlist_id}/origin
GET /v1/allowlist/public/all
GET /v1/allowlist/public/all/{resource_type}
GET /v1/allowlist/public/ip/{address}
GET /v1/allowlist/public/owned
GET /v1/allowlist/public/owned/{resource_type}
DELETE /v1/allowlist/public/{allowlist_id}
GET /v1/allowlist/public/{allowlist_id}
PUT /v1/allowlist/public/{allowlist_id}
PUT /v1/allowlist/public/{allowlist_id}/origin
GET /v1/asn/ip/{ip_address}
POST /v1/asn/prefix
GET /v1/asn/registry/all
GET /v1/asn/registry/{code}
GET /v1/asn/status/all
GET /v1/asn/status/{code}
GET /v1/asn/{number}
GET /v1/asn/{number}/prefixes
POST /v1/assess/ip
POST /v1/assess/ip/csv
GET /v1/assess/ip/{ip_address}
GET /v1/datacenter/ip/{ip_address}
POST /v1/datacenter/prefix
GET /v1/datacenter/{datacenter_id}
GET /v1/datacenter/{datacenter_id}/prefixes
GET /v1/dataset/ip
GET /v1/dataset/ip/{name}
POST /v1/denylist/private
GET /v1/denylist/private/all
GET /v1/denylist/private/all/{resource_type}
GET /v1/denylist/private/ip/{address}
DELETE /v1/denylist/private/{denylist_id}
GET /v1/denylist/private/{denylist_id}
PUT /v1/denylist/private/{denylist_id}
DELETE /v1/denylist/private/{denylist_id}/content
GET /v1/denylist/private/{denylist_id}/content
PUT /v1/denylist/private/{denylist_id}/content
PUT /v1/denylist/private/{denylist_id}/origin
GET /v1/denylist/public/all
GET /v1/denylist/public/all/{resource_type}
GET /v1/denylist/public/ip/{address}
GET /v1/denylist/public/owned
GET /v1/denylist/public/owned/{resource_type}
DELETE /v1/denylist/public/{denylist_id}
GET /v1/denylist/public/{denylist_id}
PUT /v1/denylist/public/{denylist_id}
PUT /v1/denylist/public/{denylist_id}/origin
GET /v1/denylist/reported/ip
DELETE /v1/denylist/reported/ip/all
DELETE /v1/denylist/reported/ip/{ip_address}
GET /v1/denylist/reported/ip/{ip_address}
POST /v1/geo
POST /v1/geo/csv
GET /v1/geo/{ip_address}
GET /v1/log/ip/id/{logchange_id}
GET /v1/log/ip/{ip_address}
GET /v1/origin
PUT /v1/origin
GET /v1/origin/addresses
GET /v1/origin/all
GET /v1/origin/client/analysis
GET /v1/origin/cookies
GET /v1/origin/scripts
POST /v1/origin/status
PUT /v1/origin/status
GET /v1/origin/status/detail/{status_id}
GET /v1/origin/status/details
GET /v1/origin/traffic/analysis
DELETE /v1/origin_token
POST /v1/origin_token
GET /v1/origin_token/all
PUT /v1/origin_token/disable
PUT /v1/origin_token/enable
POST /v1/origin_token/new
GET /v1/source/ip
GET /v1/source/ip/{source}
GET /v1/source/ip/{source}/range/{time_range}
GET /v1/token
GET /v1/token/activity
POST /v1/ua
POST /v1/ua/csv
GET /v1/ua/device/{code}
GET /v1/ua/family/{code}
GET /v1/ua/os/{code}
GET /v1/ua/type/{code}
GET /v1/ua/vendor/{code}
GET /v1/ua/{user_agent_urlencoded}`;

/** Split one `METHOD path` row into its two parts. */
export function splitRoute(route: string): { method: string; path: string } {
  const gap = route.indexOf(" ");
  return { method: route.slice(0, gap), path: route.slice(gap + 1) };
}

/** Stable, deterministic operation id derived from the route itself. */
export function operationIdOf(method: string, path: string): string {
  return `${method.toLowerCase()}${path.replace(/[^a-z0-9]+/gi, "_")}`;
}

/** Expand a route table into the endpoint manifest. */
export function buildEndpoints(routes: string): readonly EndpointSpec[] {
  return routes.split("\n").map((line: string): EndpointSpec => {
    const route = splitRoute(line);
    return { method: route.method, path: route.path, operationId: operationIdOf(route.method, route.path) };
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = buildEndpoints(ROUTES);
