/**
 * Zero-dependency TypeScript SDK for the Google Play EMM API.
 *
 * The HTTP engine, the hostile-input guards and the endpoint table live in
 * `@factory/core/kits/...`; this package only declares its operation table and
 * derives one method per operation from it.
 */
import { DEFAULT_BASE_URL, RequestEngine } from "@factory/core/kits/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/request-engine";
import {
  methodName,
  parseEndpointRow,
  pathParamNames,
  type EndpointSpec,
} from "@factory/core/kits/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/endpoint-table";
import {
  ApiError,
  type CallArgs,
  type ClientOptions,
  type FetchLike,
  type JsonObject,
  type PathParams,
  type QueryParams,
  type QueryValue,
  type RequestBody,
  type RequestOptions,
} from "@factory/core/kits/apisguru-apis-googleapis.com-androidenterprise-v1-openapi/http-guards";
import { ENDPOINT_ROWS } from "./endpoints";

export {
  ApiError,
  type CallArgs,
  type ClientOptions,
  type EndpointSpec,
  type FetchLike,
  type JsonObject,
  type PathParams,
  type QueryParams,
  type QueryValue,
  type RequestBody,
  type RequestOptions,
};

/** One operation with the request parts it accepts. */
export interface EndpointRow extends EndpointSpec {
  readonly flags: string;
}

/** Every operation of the OpenAPI document, parsed from the row table. */
export const ENDPOINTS: readonly EndpointRow[] = ENDPOINT_ROWS.map((line) => {
  const spec = parseEndpointRow(line);
  const flags = line.trim().split(/\s+/)[3] ?? "";
  return { ...spec, flags };
});

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ENDPOINTS.map(({ method, path, operationId }) => ({
  method,
  path,
  operationId,
}));

/** Shape of one generated operation method. */
export type OperationCall = (...args: unknown[]) => Promise<JsonObject>;

/** One method per operation, named after its operationId. */
export interface OperationSurface {
  androidenterpriseEnterprisesList: OperationCall;
  androidenterpriseEnterprisesAcknowledgeNotificationSet: OperationCall;
  androidenterpriseEnterprisesCompleteSignup: OperationCall;
  androidenterpriseEnterprisesEnroll: OperationCall;
  androidenterpriseEnterprisesPullNotificationSet: OperationCall;
  androidenterpriseEnterprisesGenerateSignupUrl: OperationCall;
  androidenterpriseEnterprisesGet: OperationCall;
  androidenterpriseEnterprisesSetAccount: OperationCall;
  androidenterpriseEnterprisesCreateEnrollmentToken: OperationCall;
  androidenterpriseEnterprisesCreateWebToken: OperationCall;
  androidenterpriseGrouplicensesList: OperationCall;
  androidenterpriseGrouplicensesGet: OperationCall;
  androidenterpriseGrouplicenseusersList: OperationCall;
  androidenterpriseProductsList: OperationCall;
  androidenterpriseProductsGet: OperationCall;
  androidenterpriseProductsGetAppRestrictionsSchema: OperationCall;
  androidenterpriseProductsApprove: OperationCall;
  androidenterpriseProductsGenerateApprovalUrl: OperationCall;
  androidenterpriseManagedconfigurationssettingsList: OperationCall;
  androidenterpriseProductsGetPermissions: OperationCall;
  androidenterpriseProductsUnapprove: OperationCall;
  androidenterpriseEnterprisesSendTestPushNotification: OperationCall;
  androidenterpriseEnterprisesGetServiceAccount: OperationCall;
  androidenterpriseServiceaccountkeysList: OperationCall;
  androidenterpriseServiceaccountkeysInsert: OperationCall;
  androidenterpriseServiceaccountkeysDelete: OperationCall;
  androidenterpriseEnterprisesGetStoreLayout: OperationCall;
  androidenterpriseEnterprisesSetStoreLayout: OperationCall;
  androidenterpriseStorelayoutpagesList: OperationCall;
  androidenterpriseStorelayoutpagesInsert: OperationCall;
  androidenterpriseStorelayoutpagesDelete: OperationCall;
  androidenterpriseStorelayoutpagesGet: OperationCall;
  androidenterpriseStorelayoutpagesUpdate: OperationCall;
  androidenterpriseStorelayoutclustersList: OperationCall;
  androidenterpriseStorelayoutclustersInsert: OperationCall;
  androidenterpriseStorelayoutclustersDelete: OperationCall;
  androidenterpriseStorelayoutclustersGet: OperationCall;
  androidenterpriseStorelayoutclustersUpdate: OperationCall;
  androidenterpriseEnterprisesUnenroll: OperationCall;
  androidenterpriseUsersList: OperationCall;
  androidenterpriseUsersInsert: OperationCall;
  androidenterpriseUsersDelete: OperationCall;
  androidenterpriseUsersGet: OperationCall;
  androidenterpriseUsersUpdate: OperationCall;
  androidenterpriseUsersGenerateAuthenticationToken: OperationCall;
  androidenterpriseUsersGetAvailableProductSet: OperationCall;
  androidenterpriseUsersSetAvailableProductSet: OperationCall;
  androidenterpriseUsersRevokeDeviceAccess: OperationCall;
  androidenterpriseDevicesList: OperationCall;
  androidenterpriseDevicesGet: OperationCall;
  androidenterpriseDevicesUpdate: OperationCall;
  androidenterpriseDevicesForceReportUpload: OperationCall;
  androidenterpriseInstallsList: OperationCall;
  androidenterpriseInstallsDelete: OperationCall;
  androidenterpriseInstallsGet: OperationCall;
  androidenterpriseInstallsUpdate: OperationCall;
  androidenterpriseManagedconfigurationsfordeviceList: OperationCall;
  androidenterpriseManagedconfigurationsfordeviceDelete: OperationCall;
  androidenterpriseManagedconfigurationsfordeviceGet: OperationCall;
  androidenterpriseManagedconfigurationsfordeviceUpdate: OperationCall;
  androidenterpriseDevicesGetState: OperationCall;
  androidenterpriseDevicesSetState: OperationCall;
  androidenterpriseEntitlementsList: OperationCall;
  androidenterpriseEntitlementsDelete: OperationCall;
  androidenterpriseEntitlementsGet: OperationCall;
  androidenterpriseEntitlementsUpdate: OperationCall;
  androidenterpriseManagedconfigurationsforuserList: OperationCall;
  androidenterpriseManagedconfigurationsforuserDelete: OperationCall;
  androidenterpriseManagedconfigurationsforuserGet: OperationCall;
  androidenterpriseManagedconfigurationsforuserUpdate: OperationCall;
  androidenterpriseWebappsList: OperationCall;
  androidenterpriseWebappsInsert: OperationCall;
  androidenterpriseWebappsDelete: OperationCall;
  androidenterpriseWebappsGet: OperationCall;
  androidenterpriseWebappsUpdate: OperationCall;
  androidenterprisePermissionsGet: OperationCall;
}

/** Typed client for the Google Play EMM API. */
export type OrchidClient = OrchidClientCore & OperationSurface;

class OrchidClientCore extends RequestEngine {
  constructor(options: ClientOptions = {}) {
    super({ ...options, baseUrl: options.baseUrl ?? DEFAULT_BASE_URL });
    const target = this as unknown as Record<string, OperationCall>;
    for (const endpoint of ENDPOINTS) {
      target[methodName(endpoint.operationId)] = (...args: unknown[]) => this.invoke(endpoint, args);
    }
  }

  /** Splits positional arguments into path, query, body and options. */
  private invoke(endpoint: EndpointRow, args: readonly unknown[]): Promise<JsonObject> {
    const pathParams: PathParams = {};
    let index = 0;
    for (const name of pathParamNames(endpoint.path)) {
      const value = args[index];
      index += 1;
      if (value === undefined || value === null) {
        continue;
      }
      pathParams[name] = String(value);
    }
    const query = endpoint.flags.includes("q") ? ((args[index++] as QueryParams | undefined) ?? {}) : {};
    const body = endpoint.flags.includes("b") ? (args[index++] as RequestBody) : undefined;
    const options = (args[index] as RequestOptions | undefined) ?? {};
    const callArgs: CallArgs = { pathParams, query, body, options };
    return this.call<JsonObject>(endpoint.method, endpoint.path, callArgs);
  }
}

/** Client constructor, typed with the full generated operation surface. */
export const OrchidClient = OrchidClientCore as unknown as {
  new (options?: ClientOptions): OrchidClient;
};

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
