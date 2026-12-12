import { ROUTES, routeOf } from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/rows";
import { dispatch } from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/dispatch";
import { HardenedAwsClient } from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/transport";
import type * as T from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/types";

export { ApiError } from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/errors";
export * from "@factory/core/kits/apisguru-apis-amazonaws.com-workspaces-web-2020-07-08-openapi/types";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly T.EndpointSpec[] = ROUTES.map((route) => ({
  method: route.method,
  path: route.path,
  operationId: route.operationId,
}));

/**
 * Typed client for Amazon WorkSpaces Web.
 *
 * The request material is validated before it reaches `fetch` by the shared
 * hardened transport: path parameters are single-segment encoded, header
 * names/values reject CRLF and control characters, query keys reject
 * prototype-pollution names, bodies are rebuilt as plain objects dropping
 * unsafe keys, and the request origin is pinned to the configured API root.
 *
 * @example
 * const client = new WorkSpacesWebClient({ region: "eu-west-1" });
 * const { portalArn } = await client.createPortal({ displayName: "support" });
 */
export class WorkSpacesWebClient extends HardenedAwsClient {
  constructor(options: T.ClientOptions = {}) {
    super("workspaces-web", options);
  }

  /** Dispatch one operation row through the generic transport. */
  private op<Result>(
    operationId: string,
    input: Readonly<Record<string, unknown>>,
    options: T.RequestOptions
  ): Promise<Result> {
    return dispatch<Result>(this, routeOf(operationId), input, options);
  }

  associateBrowserSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<T.AssociateResponse> {
    return this.op("AssociateBrowserSettings", i, o);
  }

  associateIpAccessSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<T.AssociateResponse> {
    return this.op("AssociateIpAccessSettings", i, o);
  }

  associateNetworkSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<T.AssociateResponse> {
    return this.op("AssociateNetworkSettings", i, o);
  }

  associateTrustStore(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<T.AssociateResponse> {
    return this.op("AssociateTrustStore", i, o);
  }

  associateUserAccessLoggingSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<T.AssociateResponse> {
    return this.op("AssociateUserAccessLoggingSettings", i, o);
  }

  associateUserSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<T.AssociateResponse> {
    return this.op("AssociateUserSettings", i, o);
  }

  createBrowserSettings(i: T.Input = {}, o: T.RequestOptions = {}): Promise<T.CreatedResource> {
    return this.op("CreateBrowserSettings", i, o);
  }

  listBrowserSettings(i: T.Input = {}, o: T.RequestOptions = {}): Promise<{ browserSettings?: readonly T.BrowserSettingsSummary[]; nextToken?: string }> {
    return this.op("ListBrowserSettings", i, o);
  }

  createIdentityProvider(i: T.Input, o: T.RequestOptions = {}): Promise<T.CreatedResource> {
    return this.op("CreateIdentityProvider", i, o);
  }

  createIpAccessSettings(i: T.Input, o: T.RequestOptions = {}): Promise<T.CreatedResource> {
    return this.op("CreateIpAccessSettings", i, o);
  }

  listIpAccessSettings(i: T.Input = {}, o: T.RequestOptions = {}): Promise<{ ipAccessSettings?: readonly T.IpAccessSettingsSummary[]; nextToken?: string }> {
    return this.op("ListIpAccessSettings", i, o);
  }

  createNetworkSettings(i: T.Input, o: T.RequestOptions = {}): Promise<T.CreatedResource> {
    return this.op("CreateNetworkSettings", i, o);
  }

  listNetworkSettings(i: T.Input = {}, o: T.RequestOptions = {}): Promise<{ networkSettings?: readonly T.NetworkSettingsSummary[]; nextToken?: string }> {
    return this.op("ListNetworkSettings", i, o);
  }

  createPortal(i: T.Input = {}, o: T.RequestOptions = {}): Promise<T.CreatedResource> {
    return this.op("CreatePortal", i, o);
  }

  listPortals(i: T.Input = {}, o: T.RequestOptions = {}): Promise<{ portals?: readonly T.PortalSummary[]; nextToken?: string }> {
    return this.op("ListPortals", i, o);
  }

  createTrustStore(i: T.Input, o: T.RequestOptions = {}): Promise<T.CreatedResource> {
    return this.op("CreateTrustStore", i, o);
  }

  listTrustStores(i: T.Input = {}, o: T.RequestOptions = {}): Promise<{ trustStores?: readonly T.TrustStoreSummary[]; nextToken?: string }> {
    return this.op("ListTrustStores", i, o);
  }

  createUserAccessLoggingSettings(i: T.Input, o: T.RequestOptions = {}): Promise<T.CreatedResource> {
    return this.op("CreateUserAccessLoggingSettings", i, o);
  }

  listUserAccessLoggingSettings(i: T.Input = {}, o: T.RequestOptions = {}): Promise<{ userAccessLoggingSettings?: readonly T.UserAccessLoggingSettingsSummary[]; nextToken?: string }> {
    return this.op("ListUserAccessLoggingSettings", i, o);
  }

  createUserSettings(i: T.Input, o: T.RequestOptions = {}): Promise<T.CreatedResource> {
    return this.op("CreateUserSettings", i, o);
  }

  listUserSettings(i: T.Input = {}, o: T.RequestOptions = {}): Promise<{ userSettings?: readonly T.UserSettingsSummary[]; nextToken?: string }> {
    return this.op("ListUserSettings", i, o);
  }

  deleteBrowserSettings(i: T.Input<"browserSettingsArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DeleteBrowserSettings", i, o);
  }

  getBrowserSettings(i: T.Input<"browserSettingsArn">, o: T.RequestOptions = {}): Promise<{ browserSettings?: T.BrowserSettings }> {
    return this.op("GetBrowserSettings", i, o);
  }

  updateBrowserSettings(i: T.Input<"browserSettingsArn">, o: T.RequestOptions = {}): Promise<{ browserSettings?: T.BrowserSettings }> {
    return this.op("UpdateBrowserSettings", i, o);
  }

  deleteIdentityProvider(i: T.Input<"identityProviderArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DeleteIdentityProvider", i, o);
  }

  getIdentityProvider(i: T.Input<"identityProviderArn">, o: T.RequestOptions = {}): Promise<{ identityProvider?: T.IdentityProvider }> {
    return this.op("GetIdentityProvider", i, o);
  }

  updateIdentityProvider(i: T.Input<"identityProviderArn">, o: T.RequestOptions = {}): Promise<{ identityProvider?: T.IdentityProvider }> {
    return this.op("UpdateIdentityProvider", i, o);
  }

  deleteIpAccessSettings(i: T.Input<"ipAccessSettingsArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DeleteIpAccessSettings", i, o);
  }

  getIpAccessSettings(i: T.Input<"ipAccessSettingsArn">, o: T.RequestOptions = {}): Promise<{ ipAccessSettings?: T.IpAccessSettings }> {
    return this.op("GetIpAccessSettings", i, o);
  }

  updateIpAccessSettings(i: T.Input<"ipAccessSettingsArn">, o: T.RequestOptions = {}): Promise<{ ipAccessSettings?: T.IpAccessSettings }> {
    return this.op("UpdateIpAccessSettings", i, o);
  }

  deleteNetworkSettings(i: T.Input<"networkSettingsArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DeleteNetworkSettings", i, o);
  }

  getNetworkSettings(i: T.Input<"networkSettingsArn">, o: T.RequestOptions = {}): Promise<{ networkSettings?: T.NetworkSettings }> {
    return this.op("GetNetworkSettings", i, o);
  }

  updateNetworkSettings(i: T.Input<"networkSettingsArn">, o: T.RequestOptions = {}): Promise<{ networkSettings?: T.NetworkSettings }> {
    return this.op("UpdateNetworkSettings", i, o);
  }

  deletePortal(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DeletePortal", i, o);
  }

  getPortal(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<{ portal?: T.Portal }> {
    return this.op("GetPortal", i, o);
  }

  updatePortal(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<{ portal?: T.Portal }> {
    return this.op("UpdatePortal", i, o);
  }

  deleteTrustStore(i: T.Input<"trustStoreArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DeleteTrustStore", i, o);
  }

  getTrustStore(i: T.Input<"trustStoreArn">, o: T.RequestOptions = {}): Promise<{ trustStore?: T.TrustStore }> {
    return this.op("GetTrustStore", i, o);
  }

  updateTrustStore(i: T.Input<"trustStoreArn">, o: T.RequestOptions = {}): Promise<{ trustStoreArn?: string }> {
    return this.op("UpdateTrustStore", i, o);
  }

  deleteUserAccessLoggingSettings(i: T.Input<"userAccessLoggingSettingsArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DeleteUserAccessLoggingSettings", i, o);
  }

  getUserAccessLoggingSettings(i: T.Input<"userAccessLoggingSettingsArn">, o: T.RequestOptions = {}): Promise<{ userAccessLoggingSettings?: T.UserAccessLoggingSettings }> {
    return this.op("GetUserAccessLoggingSettings", i, o);
  }

  updateUserAccessLoggingSettings(i: T.Input<"userAccessLoggingSettingsArn">, o: T.RequestOptions = {}): Promise<{ userAccessLoggingSettings?: T.UserAccessLoggingSettings }> {
    return this.op("UpdateUserAccessLoggingSettings", i, o);
  }

  deleteUserSettings(i: T.Input<"userSettingsArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DeleteUserSettings", i, o);
  }

  getUserSettings(i: T.Input<"userSettingsArn">, o: T.RequestOptions = {}): Promise<{ userSettings?: T.UserSettings }> {
    return this.op("GetUserSettings", i, o);
  }

  updateUserSettings(i: T.Input<"userSettingsArn">, o: T.RequestOptions = {}): Promise<{ userSettings?: T.UserSettings }> {
    return this.op("UpdateUserSettings", i, o);
  }

  disassociateBrowserSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DisassociateBrowserSettings", i, o);
  }

  disassociateIpAccessSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DisassociateIpAccessSettings", i, o);
  }

  disassociateNetworkSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DisassociateNetworkSettings", i, o);
  }

  disassociateTrustStore(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DisassociateTrustStore", i, o);
  }

  disassociateUserAccessLoggingSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DisassociateUserAccessLoggingSettings", i, o);
  }

  disassociateUserSettings(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("DisassociateUserSettings", i, o);
  }

  getPortalServiceProviderMetadata(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<{ portalArn?: string; serviceProviderSamlMetadata?: string }> {
    return this.op("GetPortalServiceProviderMetadata", i, o);
  }

  getTrustStoreCertificate(i: T.Input<"trustStoreArn">, o: T.RequestOptions = {}): Promise<{ certificate?: T.Certificate; trustStoreArn?: string }> {
    return this.op("GetTrustStoreCertificate", i, o);
  }

  listIdentityProviders(i: T.Input<"portalArn">, o: T.RequestOptions = {}): Promise<{ identityProviders?: readonly T.IdentityProviderSummary[]; nextToken?: string }> {
    return this.op("ListIdentityProviders", i, o);
  }

  listTagsForResource(i: T.Input<"resourceArn">, o: T.RequestOptions = {}): Promise<{ tags?: readonly T.Tag[] }> {
    return this.op("ListTagsForResource", i, o);
  }

  tagResource(i: T.Input<"resourceArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("TagResource", i, o);
  }

  listTrustStoreCertificates(i: T.Input<"trustStoreArn">, o: T.RequestOptions = {}): Promise<{ certificateList?: readonly T.CertificateSummary[]; nextToken?: string; trustStoreArn?: string }> {
    return this.op("ListTrustStoreCertificates", i, o);
  }

  untagResource(i: T.Input<"resourceArn">, o: T.RequestOptions = {}): Promise<void> {
    return this.op("UntagResource", i, o);
  }
}

/** Convenience factory mirroring `new WorkSpacesWebClient(options)`. */
export function createClient(options: T.ClientOptions = {}): WorkSpacesWebClient {
  return new WorkSpacesWebClient(options);
}
