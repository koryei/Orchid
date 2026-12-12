/** One OpenAPI operation of Amazon WorkSpaces Web as a compact tuple row. */
export type RouteTuple = readonly [method: string, path: string, operationId: string];

/** Expanded route with the path parameter name and query slot precomputed. */
export interface Route {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  /** First `{placeholder}` of the path template, if any. */
  readonly key: string | undefined;
  /** Query parameter named by the `#slot` suffix of the path, if any. */
  readonly slot: string | undefined;
}

/** Every operation of the API document, in OpenAPI order. */
export const ROUTE_TUPLES: readonly RouteTuple[] = [
  ["PUT", "/portals/{portalArn}/browserSettings#browserSettingsArn", "AssociateBrowserSettings"],
  ["PUT", "/portals/{portalArn}/ipAccessSettings#ipAccessSettingsArn", "AssociateIpAccessSettings"],
  ["PUT", "/portals/{portalArn}/networkSettings#networkSettingsArn", "AssociateNetworkSettings"],
  ["PUT", "/portals/{portalArn}/trustStores#trustStoreArn", "AssociateTrustStore"],
  [
    "PUT",
    "/portals/{portalArn}/userAccessLoggingSettings#userAccessLoggingSettingsArn",
    "AssociateUserAccessLoggingSettings",
  ],
  ["PUT", "/portals/{portalArn}/userSettings#userSettingsArn", "AssociateUserSettings"],
  ["POST", "/browserSettings", "CreateBrowserSettings"],
  ["GET", "/browserSettings", "ListBrowserSettings"],
  ["POST", "/identityProviders", "CreateIdentityProvider"],
  ["POST", "/ipAccessSettings", "CreateIpAccessSettings"],
  ["GET", "/ipAccessSettings", "ListIpAccessSettings"],
  ["POST", "/networkSettings", "CreateNetworkSettings"],
  ["GET", "/networkSettings", "ListNetworkSettings"],
  ["POST", "/portals", "CreatePortal"],
  ["GET", "/portals", "ListPortals"],
  ["POST", "/trustStores", "CreateTrustStore"],
  ["GET", "/trustStores", "ListTrustStores"],
  ["POST", "/userAccessLoggingSettings", "CreateUserAccessLoggingSettings"],
  ["GET", "/userAccessLoggingSettings", "ListUserAccessLoggingSettings"],
  ["POST", "/userSettings", "CreateUserSettings"],
  ["GET", "/userSettings", "ListUserSettings"],
  ["DELETE", "/browserSettings/{browserSettingsArn}", "DeleteBrowserSettings"],
  ["GET", "/browserSettings/{browserSettingsArn}", "GetBrowserSettings"],
  ["PATCH", "/browserSettings/{browserSettingsArn}", "UpdateBrowserSettings"],
  ["DELETE", "/identityProviders/{identityProviderArn}", "DeleteIdentityProvider"],
  ["GET", "/identityProviders/{identityProviderArn}", "GetIdentityProvider"],
  ["PATCH", "/identityProviders/{identityProviderArn}", "UpdateIdentityProvider"],
  ["DELETE", "/ipAccessSettings/{ipAccessSettingsArn}", "DeleteIpAccessSettings"],
  ["GET", "/ipAccessSettings/{ipAccessSettingsArn}", "GetIpAccessSettings"],
  ["PATCH", "/ipAccessSettings/{ipAccessSettingsArn}", "UpdateIpAccessSettings"],
  ["DELETE", "/networkSettings/{networkSettingsArn}", "DeleteNetworkSettings"],
  ["GET", "/networkSettings/{networkSettingsArn}", "GetNetworkSettings"],
  ["PATCH", "/networkSettings/{networkSettingsArn}", "UpdateNetworkSettings"],
  ["DELETE", "/portals/{portalArn}", "DeletePortal"],
  ["GET", "/portals/{portalArn}", "GetPortal"],
  ["PUT", "/portals/{portalArn}", "UpdatePortal"],
  ["DELETE", "/trustStores/{trustStoreArn}", "DeleteTrustStore"],
  ["GET", "/trustStores/{trustStoreArn}", "GetTrustStore"],
  ["PATCH", "/trustStores/{trustStoreArn}", "UpdateTrustStore"],
  [
    "DELETE",
    "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
    "DeleteUserAccessLoggingSettings",
  ],
  [
    "GET",
    "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
    "GetUserAccessLoggingSettings",
  ],
  [
    "PATCH",
    "/userAccessLoggingSettings/{userAccessLoggingSettingsArn}",
    "UpdateUserAccessLoggingSettings",
  ],
  ["DELETE", "/userSettings/{userSettingsArn}", "DeleteUserSettings"],
  ["GET", "/userSettings/{userSettingsArn}", "GetUserSettings"],
  ["PATCH", "/userSettings/{userSettingsArn}", "UpdateUserSettings"],
  ["DELETE", "/portals/{portalArn}/browserSettings", "DisassociateBrowserSettings"],
  ["DELETE", "/portals/{portalArn}/ipAccessSettings", "DisassociateIpAccessSettings"],
  ["DELETE", "/portals/{portalArn}/networkSettings", "DisassociateNetworkSettings"],
  ["DELETE", "/portals/{portalArn}/trustStores", "DisassociateTrustStore"],
  [
    "DELETE",
    "/portals/{portalArn}/userAccessLoggingSettings",
    "DisassociateUserAccessLoggingSettings",
  ],
  ["DELETE", "/portals/{portalArn}/userSettings", "DisassociateUserSettings"],
  ["GET", "/portalIdp/{portalArn}", "GetPortalServiceProviderMetadata"],
  ["GET", "/trustStores/{trustStoreArn}/certificate#thumbprint", "GetTrustStoreCertificate"],
  ["GET", "/portals/{portalArn}/identityProviders", "ListIdentityProviders"],
  ["GET", "/tags/{resourceArn}", "ListTagsForResource"],
  ["POST", "/tags/{resourceArn}", "TagResource"],
  ["GET", "/trustStores/{trustStoreArn}/certificates", "ListTrustStoreCertificates"],
  ["DELETE", "/tags/{resourceArn}#tagKeys", "UntagResource"],
];

/** First `{placeholder}` name of a path template. */
function firstParam(template: string): string | undefined {
  const match = /\{([^}]+)\}/.exec(template);
  return match?.[1];
}

/** Expands one tuple into a {@link Route}. */
export function toRoute([method, path, operationId]: RouteTuple): Route {
  const hash = path.indexOf("#");
  return {
    method,
    path,
    operationId,
    key: firstParam(path),
    slot: hash < 0 ? undefined : path.slice(hash + 1),
  };
}

/** All routes in OpenAPI order. */
export const ROUTES: readonly Route[] = ROUTE_TUPLES.map(toRoute);

const BY_ID: ReadonlyMap<string, Route> = new Map(ROUTES.map((route) => [route.operationId, route]));

/** Looks one route up by operation id. */
export function routeOf(operationId: string): Route {
  const route = BY_ID.get(operationId);
  if (!route) {
    throw new Error(`Unknown operation: ${operationId}`);
  }
  return route;
}
