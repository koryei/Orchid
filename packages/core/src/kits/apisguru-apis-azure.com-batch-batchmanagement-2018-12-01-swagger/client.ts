/**
 * Typed client for the Azure Batch Management API.
 *
 * One method per OpenAPI operation, all of them sharing the hardened
 * {@link HttpCore} request engine: origin-pinned URLs, single-flight bearer
 * token coalescing, bounded retries and sanitised errors.
 */
import { ApiError, HttpCore, etags } from "./core";
import {
  ACCOUNT_PATH,
  APPLICATION_PATH,
  CERTIFICATE_PATH,
  GROUP_ACCOUNTS_PATH,
  LOCATION_PATH,
  OPERATIONS_PATH,
  PACKAGE_PATH,
  POOL_PATH,
  SDK_ENDPOINTS,
  SUBSCRIPTION_ACCOUNTS_PATH,
} from "./routes";
import type {
  AccountScope,
  ApiVersionParam,
  Application,
  ApplicationPackage,
  ApplicationScope,
  BatchAccount,
  BatchAccountCreateParameters,
  BatchAccountKeys,
  BatchAccountListResult,
  BatchAccountRegenerateKeyParameters,
  BatchAccountUpdateParameters,
  BatchLocationQuota,
  Certificate,
  CertificateCreateOrUpdateParameters,
  CertificateScope,
  CheckNameAvailabilityParameters,
  CheckNameAvailabilityResult,
  ClientOptions,
  FetchLike,
  ListApplicationPackagesResult,
  ListApplicationsResult,
  ListCertificatesResult,
  ListPoolsResult,
  OperationListResult,
  OperationsListParams,
  PackageScope,
  Pool,
  PoolScope,
  RequestOptions,
  ResourceGroupScope,
  SubscriptionScope,
} from "./types";

export { ApiError, SDK_ENDPOINTS };
export { createClient } from "./factory";
export type { ClientOptions, EndpointSpec, FetchLike, QueryValue, RequestOptions, SendRequest } from "./types";

/**
 * Typed client for the Azure Batch Management API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionId: "subid", token: () => getAzureToken() });
 * const accounts = await client.batchAccountList();
 */
export class OrchidClient extends HttpCore {
  constructor(options: ClientOptions = {}) {
    super(options);
  }

  /** Collect every string-valued member of a parameter bag as a path parameter. */
  private pp(params: object): Record<string, string> {
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(params)) {
      if (typeof value === "string") {
        out[key] = value;
      }
    }
    return out;
  }

  /** `GET /providers/Microsoft.Batch/operations` */
  async operationsList(params: OperationsListParams = {}, options: RequestOptions = {}): Promise<OperationListResult> {
    return this.call<OperationListResult>("GET", OPERATIONS_PATH, {}, { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET /subscriptions/{subscriptionId}/providers/Microsoft.Batch/batchAccounts` */
  async batchAccountList(
    params: SubscriptionScope & ApiVersionParam = {},
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.call<BatchAccountListResult>("GET", SUBSCRIPTION_ACCOUNTS_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `POST .../locations/{locationName}/checkNameAvailability` */
  async locationCheckNameAvailability(
    params: SubscriptionScope & ApiVersionParam & { locationName: string; body: CheckNameAvailabilityParameters },
    options: RequestOptions = {}
  ): Promise<CheckNameAvailabilityResult> {
    return this.call<CheckNameAvailabilityResult>("POST", `${LOCATION_PATH}/checkNameAvailability`, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../locations/{locationName}/quotas` */
  async locationGetQuotas(
    params: SubscriptionScope & ApiVersionParam & { locationName: string },
    options: RequestOptions = {}
  ): Promise<BatchLocationQuota> {
    return this.call<BatchLocationQuota>("GET", `${LOCATION_PATH}/quotas`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `GET .../resourceGroups/{resourceGroupName}/providers/Microsoft.Batch/batchAccounts` */
  async batchAccountListByResourceGroup(
    params: ResourceGroupScope & ApiVersionParam,
    options: RequestOptions = {}
  ): Promise<BatchAccountListResult> {
    return this.call<BatchAccountListResult>("GET", GROUP_ACCOUNTS_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `DELETE .../batchAccounts/{accountName}` */
  async batchAccountDelete(params: AccountScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", ACCOUNT_PATH, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../batchAccounts/{accountName}` */
  async batchAccountGet(params: AccountScope & ApiVersionParam, options: RequestOptions = {}): Promise<BatchAccount> {
    return this.call<BatchAccount>("GET", ACCOUNT_PATH, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `PATCH .../batchAccounts/{accountName}` */
  async batchAccountUpdate(
    params: AccountScope & ApiVersionParam & { body: BatchAccountUpdateParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.call<BatchAccount>("PATCH", ACCOUNT_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT .../batchAccounts/{accountName}` */
  async batchAccountCreate(
    params: AccountScope & ApiVersionParam & { body: BatchAccountCreateParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccount> {
    return this.call<BatchAccount>("PUT", ACCOUNT_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../batchAccounts/{accountName}/applications` */
  async applicationList(
    params: AccountScope & ApiVersionParam & { maxresults?: number },
    options: RequestOptions = {}
  ): Promise<ListApplicationsResult> {
    return this.call<ListApplicationsResult>("GET", `${ACCOUNT_PATH}/applications`, this.pp(params), {
      apiVersion: params.apiVersion,
      query: { maxresults: params.maxresults },
      signal: options.signal,
    });
  }

  /** `DELETE .../applications/{applicationName}` */
  async applicationDelete(params: ApplicationScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", APPLICATION_PATH, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../applications/{applicationName}` */
  async applicationGet(params: ApplicationScope & ApiVersionParam, options: RequestOptions = {}): Promise<Application> {
    return this.call<Application>("GET", APPLICATION_PATH, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `PATCH .../applications/{applicationName}` */
  async applicationUpdate(
    params: ApplicationScope & ApiVersionParam & { body: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.call<Application>("PATCH", APPLICATION_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `PUT .../applications/{applicationName}` */
  async applicationCreate(
    params: ApplicationScope & ApiVersionParam & { body?: Application },
    options: RequestOptions = {}
  ): Promise<Application> {
    return this.call<Application>("PUT", APPLICATION_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../applications/{applicationName}/versions` */
  async applicationPackageList(
    params: ApplicationScope & ApiVersionParam & { maxresults?: number },
    options: RequestOptions = {}
  ): Promise<ListApplicationPackagesResult> {
    return this.call<ListApplicationPackagesResult>("GET", `${APPLICATION_PATH}/versions`, this.pp(params), {
      apiVersion: params.apiVersion,
      query: { maxresults: params.maxresults },
      signal: options.signal,
    });
  }

  /** `DELETE .../applications/{applicationName}/versions/{versionName}` */
  async applicationPackageDelete(params: PackageScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", PACKAGE_PATH, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../applications/{applicationName}/versions/{versionName}` */
  async applicationPackageGet(params: PackageScope & ApiVersionParam, options: RequestOptions = {}): Promise<ApplicationPackage> {
    return this.call<ApplicationPackage>("GET", PACKAGE_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `PUT .../applications/{applicationName}/versions/{versionName}` */
  async applicationPackageCreate(
    params: PackageScope & ApiVersionParam & { body?: ApplicationPackage },
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.call<ApplicationPackage>("PUT", PACKAGE_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST .../applications/{applicationName}/versions/{versionName}/activate` */
  async applicationPackageActivate(
    params: PackageScope & ApiVersionParam & { body: { format: string } },
    options: RequestOptions = {}
  ): Promise<ApplicationPackage> {
    return this.call<ApplicationPackage>("POST", `${PACKAGE_PATH}/activate`, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `GET .../batchAccounts/{accountName}/certificates` */
  async certificateListByBatchAccount(
    params: AccountScope & ApiVersionParam & { maxresults?: number; $select?: string; $filter?: string },
    options: RequestOptions = {}
  ): Promise<ListCertificatesResult> {
    return this.call<ListCertificatesResult>("GET", `${ACCOUNT_PATH}/certificates`, this.pp(params), {
      apiVersion: params.apiVersion,
      query: { maxresults: params.maxresults, $select: params.$select, $filter: params.$filter },
      signal: options.signal,
    });
  }

  /** `DELETE .../certificates/{certificateName}` */
  async certificateDelete(params: CertificateScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", CERTIFICATE_PATH, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../certificates/{certificateName}` */
  async certificateGet(params: CertificateScope & ApiVersionParam, options: RequestOptions = {}): Promise<Certificate> {
    return this.call<Certificate>("GET", CERTIFICATE_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `PATCH .../certificates/{certificateName}` */
  async certificateUpdate(
    params: CertificateScope & ApiVersionParam & { body: CertificateCreateOrUpdateParameters; ifMatch?: string },
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.call<Certificate>("PATCH", CERTIFICATE_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      headers: etags(params.ifMatch),
      signal: options.signal,
    });
  }

  /** `PUT .../certificates/{certificateName}` */
  async certificateCreate(
    params: CertificateScope &
      ApiVersionParam & { body: CertificateCreateOrUpdateParameters; ifMatch?: string; ifNoneMatch?: string },
    options: RequestOptions = {}
  ): Promise<Certificate> {
    return this.call<Certificate>("PUT", CERTIFICATE_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      headers: etags(params.ifMatch, params.ifNoneMatch),
      signal: options.signal,
    });
  }

  /** `POST .../certificates/{certificateName}/cancelDelete` */
  async certificateCancelDeletion(params: CertificateScope & ApiVersionParam, options: RequestOptions = {}): Promise<Certificate> {
    return this.call<Certificate>("POST", `${CERTIFICATE_PATH}/cancelDelete`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `POST .../batchAccounts/{accountName}/listKeys` */
  async batchAccountGetKeys(params: AccountScope & ApiVersionParam, options: RequestOptions = {}): Promise<BatchAccountKeys> {
    return this.call<BatchAccountKeys>("POST", `${ACCOUNT_PATH}/listKeys`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `GET .../batchAccounts/{accountName}/pools` */
  async poolListByBatchAccount(
    params: AccountScope & ApiVersionParam & { maxresults?: number; $select?: string; $filter?: string },
    options: RequestOptions = {}
  ): Promise<ListPoolsResult> {
    return this.call<ListPoolsResult>("GET", `${ACCOUNT_PATH}/pools`, this.pp(params), {
      apiVersion: params.apiVersion,
      query: { maxresults: params.maxresults, $select: params.$select, $filter: params.$filter },
      signal: options.signal,
    });
  }

  /** `DELETE .../pools/{poolName}` */
  async poolDelete(params: PoolScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("DELETE", POOL_PATH, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `GET .../pools/{poolName}` */
  async poolGet(params: PoolScope & ApiVersionParam, options: RequestOptions = {}): Promise<Pool> {
    return this.call<Pool>("GET", POOL_PATH, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `PATCH .../pools/{poolName}` */
  async poolUpdate(params: PoolScope & ApiVersionParam & { body: Pool; ifMatch?: string }, options: RequestOptions = {}): Promise<Pool> {
    return this.call<Pool>("PATCH", POOL_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      headers: etags(params.ifMatch),
      signal: options.signal,
    });
  }

  /** `PUT .../pools/{poolName}` */
  async poolCreate(
    params: PoolScope & ApiVersionParam & { body: Pool; ifMatch?: string; ifNoneMatch?: string },
    options: RequestOptions = {}
  ): Promise<Pool> {
    return this.call<Pool>("PUT", POOL_PATH, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      headers: etags(params.ifMatch, params.ifNoneMatch),
      signal: options.signal,
    });
  }

  /** `POST .../pools/{poolName}/disableAutoScale` */
  async poolDisableAutoScale(params: PoolScope & ApiVersionParam, options: RequestOptions = {}): Promise<Pool> {
    return this.call<Pool>("POST", `${POOL_PATH}/disableAutoScale`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }

  /** `POST .../pools/{poolName}/stopResize` */
  async poolStopResize(params: PoolScope & ApiVersionParam, options: RequestOptions = {}): Promise<Pool> {
    return this.call<Pool>("POST", `${POOL_PATH}/stopResize`, this.pp(params), { apiVersion: params.apiVersion, signal: options.signal });
  }

  /** `POST .../batchAccounts/{accountName}/regenerateKeys` */
  async batchAccountRegenerateKey(
    params: AccountScope & ApiVersionParam & { body: BatchAccountRegenerateKeyParameters },
    options: RequestOptions = {}
  ): Promise<BatchAccountKeys> {
    return this.call<BatchAccountKeys>("POST", `${ACCOUNT_PATH}/regenerateKeys`, this.pp(params), {
      apiVersion: params.apiVersion,
      body: params.body,
      signal: options.signal,
    });
  }

  /** `POST .../batchAccounts/{accountName}/syncAutoStorageKeys` */
  async batchAccountSynchronizeAutoStorageKeys(params: AccountScope & ApiVersionParam, options: RequestOptions = {}): Promise<void> {
    return this.call<void>("POST", `${ACCOUNT_PATH}/syncAutoStorageKeys`, this.pp(params), {
      apiVersion: params.apiVersion,
      signal: options.signal,
    });
  }
}
