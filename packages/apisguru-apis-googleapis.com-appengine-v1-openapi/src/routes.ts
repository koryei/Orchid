/**
 * Compact route table for the App Engine Admin API.
 *
 * Every operation is described exactly once here; `SDK_ENDPOINTS`, the typed
 * client methods and the MCP tool catalogue are all derived from this table so
 * the OpenAPI parity check can never drift from the implementation.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** One compact route-table entry. */
export interface Route {
  /** HTTP verb. */
  readonly m: string;
  /** URL path template. */
  readonly p: string;
  /** camelCase method name installed on the client. */
  readonly c: string;
  /** Operation id suffix after `appengine.`. */
  readonly o: string;
  /** Query parameter names carried by the operation. */
  readonly q?: readonly string[];
  /** Whether the operation accepts a JSON request body. */
  readonly b?: boolean;
  /** Whether the request body is the first argument (body, global, options). */
  readonly f?: boolean;
}

/** Single source of truth for all App Engine Admin API operations. */
export const ROUTES: readonly Route[] = [
  { m: "POST", p: "/v1/apps", c: "appsCreate", o: "apps.create", b: true, f: true },
  { m: "GET", p: "/v1/apps/{appsId}", c: "appsGet", o: "apps.get", q: ["includeExtraData"] },
  { m: "PATCH", p: "/v1/apps/{appsId}", c: "appsPatch", o: "apps.patch", q: ["updateMask"], b: true },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/authorizedCertificates",
    c: "authorizedCertificatesList",
    o: "apps.authorizedCertificates.list",
    q: ["pageSize", "pageToken", "view"],
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/authorizedCertificates",
    c: "authorizedCertificatesCreate",
    o: "apps.authorizedCertificates.create",
    b: true,
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    c: "authorizedCertificatesDelete",
    o: "apps.authorizedCertificates.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    c: "authorizedCertificatesGet",
    o: "apps.authorizedCertificates.get",
    q: ["view"],
  },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/authorizedCertificates/{authorizedCertificatesId}",
    c: "authorizedCertificatesPatch",
    o: "apps.authorizedCertificates.patch",
    q: ["updateMask"],
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/authorizedDomains",
    c: "authorizedDomainsList",
    o: "apps.authorizedDomains.list",
    q: ["pageSize", "pageToken"],
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/domainMappings",
    c: "domainMappingsList",
    o: "apps.domainMappings.list",
    q: ["pageSize", "pageToken"],
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/domainMappings",
    c: "domainMappingsCreate",
    o: "apps.domainMappings.create",
    q: ["overrideStrategy"],
    b: true,
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    c: "domainMappingsDelete",
    o: "apps.domainMappings.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    c: "domainMappingsGet",
    o: "apps.domainMappings.get",
  },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/domainMappings/{domainMappingsId}",
    c: "domainMappingsPatch",
    o: "apps.domainMappings.patch",
    q: ["updateMask"],
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/firewall/ingressRules",
    c: "ingressRulesList",
    o: "apps.firewall.ingressRules.list",
    q: ["matchingAddress", "pageSize", "pageToken"],
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/firewall/ingressRules",
    c: "ingressRulesCreate",
    o: "apps.firewall.ingressRules.create",
    b: true,
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    c: "ingressRulesDelete",
    o: "apps.firewall.ingressRules.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    c: "ingressRulesGet",
    o: "apps.firewall.ingressRules.get",
  },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/firewall/ingressRules/{ingressRulesId}",
    c: "ingressRulesPatch",
    o: "apps.firewall.ingressRules.patch",
    q: ["updateMask"],
    b: true,
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/firewall/ingressRules:batchUpdate",
    c: "ingressRulesBatchUpdate",
    o: "apps.firewall.ingressRules.batchUpdate",
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/locations",
    c: "locationsList",
    o: "apps.locations.list",
    q: ["filter", "pageSize", "pageToken"],
  },
  { m: "GET", p: "/v1/apps/{appsId}/locations/{locationsId}", c: "locationsGet", o: "apps.locations.get" },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/operations",
    c: "operationsList",
    o: "apps.operations.list",
    q: ["filter", "pageSize", "pageToken"],
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/operations/{operationsId}",
    c: "operationsGet",
    o: "apps.operations.get",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services",
    c: "servicesList",
    o: "apps.services.list",
    q: ["pageSize", "pageToken"],
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/services/{servicesId}",
    c: "servicesDelete",
    o: "apps.services.delete",
  },
  { m: "GET", p: "/v1/apps/{appsId}/services/{servicesId}", c: "servicesGet", o: "apps.services.get" },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/services/{servicesId}",
    c: "servicesPatch",
    o: "apps.services.patch",
    q: ["migrateTraffic", "updateMask"],
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions",
    c: "versionsList",
    o: "apps.services.versions.list",
    q: ["pageSize", "pageToken", "view"],
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions",
    c: "versionsCreate",
    o: "apps.services.versions.create",
    b: true,
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    c: "versionsDelete",
    o: "apps.services.versions.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    c: "versionsGet",
    o: "apps.services.versions.get",
    q: ["view"],
  },
  {
    m: "PATCH",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}",
    c: "versionsPatch",
    o: "apps.services.versions.patch",
    q: ["updateMask"],
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances",
    c: "instancesList",
    o: "apps.services.versions.instances.list",
    q: ["pageSize", "pageToken"],
  },
  {
    m: "DELETE",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
    c: "instancesDelete",
    o: "apps.services.versions.instances.delete",
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}",
    c: "instancesGet",
    o: "apps.services.versions.instances.get",
  },
  {
    m: "POST",
    p: "/v1/apps/{appsId}/services/{servicesId}/versions/{versionsId}/instances/{instancesId}:debug",
    c: "instancesDebug",
    o: "apps.services.versions.instances.debug",
    b: true,
  },
  {
    m: "GET",
    p: "/v1/apps/{appsId}:listRuntimes",
    c: "appsListRuntimes",
    o: "apps.listRuntimes",
    q: ["environment"],
  },
  { m: "POST", p: "/v1/apps/{appsId}:repair", c: "appsRepair", o: "apps.repair", b: true },
  {
    m: "GET",
    p: "/v1/projects/{projectsId}/locations/{locationsId}/applications/{applicationsId}/authorizedDomains",
    c: "projectsLocationsApplicationsAuthorizedDomainsList",
    o: "projects.locations.applications.authorizedDomains.list",
    q: ["pageSize", "pageToken"],
  },
];

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((row) => ({
  method: row.m,
  path: row.p,
  operationId: `appengine.${row.o}`,
}));
