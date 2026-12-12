/**
 * Typed method surface of the Azure Batch Management SDK, one method per
 * OpenAPI operation, generated from the endpoint table at load time.
 */
import type {
  AccountParams,
  ApplicationPackageParams,
  ApplicationParams,
  CertificateParams,
  ListParams,
  LocationParams,
  OperationsListParams,
  PoolParams,
  RequestOptions,
  ResourceGroupParams,
  SubscriptionParams,
} from "./api-params";
import type {
  ActivateApplicationPackageParameters,
  Application,
  ApplicationPackage,
  BatchAccount,
  BatchAccountCreateParameters,
  BatchAccountKeys,
  BatchAccountListResult,
  BatchAccountRegenerateKeyParameters,
  BatchAccountUpdateParameters,
  BatchLocationQuota,
  Certificate,
  CertificateCreateOrUpdateParameters,
  CheckNameAvailabilityParameters,
  CheckNameAvailabilityResult,
  ListApplicationPackagesResult,
  ListApplicationsResult,
  ListCertificatesResult,
  ListPoolsResult,
  OperationListResult,
  Pool,
} from "./models";

/** Typed surface of every SDK operation, generated from the endpoint table. */
export interface ClientMethods {
  operationsList(params?: OperationsListParams, options?: RequestOptions): Promise<OperationListResult>;
  locationCheckNameAvailability(
    params: LocationParams & { body: CheckNameAvailabilityParameters },
    options?: RequestOptions
  ): Promise<CheckNameAvailabilityResult>;
  locationGetQuotas(params: LocationParams, options?: RequestOptions): Promise<BatchLocationQuota>;
  batchAccountList(params: SubscriptionParams, options?: RequestOptions): Promise<BatchAccountListResult>;
  batchAccountListByResourceGroup(
    params: ResourceGroupParams,
    options?: RequestOptions
  ): Promise<BatchAccountListResult>;
  batchAccountGet(params: AccountParams, options?: RequestOptions): Promise<BatchAccount>;
  batchAccountCreate(
    params: AccountParams & { body: BatchAccountCreateParameters },
    options?: RequestOptions
  ): Promise<BatchAccount>;
  batchAccountUpdate(
    params: AccountParams & { body: BatchAccountUpdateParameters },
    options?: RequestOptions
  ): Promise<BatchAccount>;
  batchAccountDelete(params: AccountParams, options?: RequestOptions): Promise<void>;
  batchAccountGetKeys(params: AccountParams, options?: RequestOptions): Promise<BatchAccountKeys>;
  batchAccountRegenerateKey(
    params: AccountParams & { body: BatchAccountRegenerateKeyParameters },
    options?: RequestOptions
  ): Promise<BatchAccountKeys>;
  batchAccountSynchronizeAutoStorageKeys(params: AccountParams, options?: RequestOptions): Promise<void>;
  applicationList(
    params: AccountParams & { maxresults?: number },
    options?: RequestOptions
  ): Promise<ListApplicationsResult>;
  applicationGet(params: ApplicationParams, options?: RequestOptions): Promise<Application>;
  applicationCreate(
    params: ApplicationParams & { body?: Application },
    options?: RequestOptions
  ): Promise<Application>;
  applicationUpdate(
    params: ApplicationParams & { body: Application },
    options?: RequestOptions
  ): Promise<Application>;
  applicationDelete(params: ApplicationParams, options?: RequestOptions): Promise<void>;
  applicationPackageList(
    params: ApplicationParams & { maxresults?: number },
    options?: RequestOptions
  ): Promise<ListApplicationPackagesResult>;
  applicationPackageGet(
    params: ApplicationPackageParams,
    options?: RequestOptions
  ): Promise<ApplicationPackage>;
  applicationPackageCreate(
    params: ApplicationPackageParams & { body?: ApplicationPackage },
    options?: RequestOptions
  ): Promise<ApplicationPackage>;
  applicationPackageDelete(params: ApplicationPackageParams, options?: RequestOptions): Promise<void>;
  applicationPackageActivate(
    params: ApplicationPackageParams & { body: ActivateApplicationPackageParameters },
    options?: RequestOptions
  ): Promise<ApplicationPackage>;
  certificateListByBatchAccount(
    params: AccountParams & ListParams,
    options?: RequestOptions
  ): Promise<ListCertificatesResult>;
  certificateGet(params: CertificateParams, options?: RequestOptions): Promise<Certificate>;
  certificateCreate(
    params: CertificateParams & { body: CertificateCreateOrUpdateParameters },
    options?: RequestOptions
  ): Promise<Certificate>;
  certificateUpdate(
    params: CertificateParams & { body: CertificateCreateOrUpdateParameters },
    options?: RequestOptions
  ): Promise<Certificate>;
  certificateDelete(params: CertificateParams, options?: RequestOptions): Promise<void>;
  certificateCancelDeletion(params: CertificateParams, options?: RequestOptions): Promise<Certificate>;
  poolListByBatchAccount(
    params: AccountParams & ListParams,
    options?: RequestOptions
  ): Promise<ListPoolsResult>;
  poolGet(params: PoolParams, options?: RequestOptions): Promise<Pool>;
  poolCreate(params: PoolParams & { body: Pool }, options?: RequestOptions): Promise<Pool>;
  poolUpdate(params: PoolParams & { body: Pool }, options?: RequestOptions): Promise<Pool>;
  poolDelete(params: PoolParams, options?: RequestOptions): Promise<void>;
  poolDisableAutoScale(params: PoolParams, options?: RequestOptions): Promise<Pool>;
  poolStopResize(params: PoolParams, options?: RequestOptions): Promise<Pool>;
}
