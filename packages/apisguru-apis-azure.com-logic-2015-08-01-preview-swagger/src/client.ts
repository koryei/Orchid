/**
 * Zero-dependency TypeScript SDK for the Azure Logic Apps Resource Provider.
 *
 * The request pipeline, endpoint table, hardening helpers and models live in
 * the shared `@factory/core` kit; this entry adds the typed method surface.
 */
import { OrchidClient as BaseClient } from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/transport";
import { installOperations, operationOf } from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/dispatch";
import type {
  AgreementParams,
  CertificateParams,
  ClientOptions,
  IntegrationAccountAgreementsListParams,
  IntegrationAccountCertificatesListParams,
  IntegrationAccountMapsListParams,
  IntegrationAccountParams,
  IntegrationAccountPartnersListParams,
  IntegrationAccountSchemasListParams,
  IntegrationAccountsListByResourceGroupParams,
  IntegrationAccountsListBySubscriptionParams,
  ListCallbackUrlParameters,
  MapParams,
  PartnerParams,
  RequestOptions,
  SchemaParams,
} from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/types";
import type {
  IntegrationAccount,
  IntegrationAccountAgreement,
  IntegrationAccountCertificate,
  IntegrationAccountMap,
  IntegrationAccountPartner,
  IntegrationAccountSchema,
} from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/models";

export * from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/models";
export * from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/types";
export { ApiError } from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/transport";
export { ENDPOINTS as SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-azure.com-logic-2015-08-01-preview-swagger/endpoints";

/** Typed method surface installed on the client at construction time. */
export interface OrchidClient {
  integrationAccountsListBySubscription(p: IntegrationAccountsListBySubscriptionParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountsListByResourceGroup(p: IntegrationAccountsListByResourceGroupParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountsDelete(p: IntegrationAccountParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountsGet(p: IntegrationAccountParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountsUpdate(p: IntegrationAccountParams, body?: IntegrationAccount, o?: RequestOptions): Promise<unknown>;
  integrationAccountsCreateOrUpdate(p: IntegrationAccountParams, body?: IntegrationAccount, o?: RequestOptions): Promise<unknown>;
  integrationAccountsListCallbackUrl(p: IntegrationAccountParams, body?: ListCallbackUrlParameters, o?: RequestOptions): Promise<unknown>;
  integrationAccountAgreementsList(p: IntegrationAccountAgreementsListParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountAgreementsDelete(p: AgreementParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountAgreementsGet(p: AgreementParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountAgreementsCreateOrUpdate(p: AgreementParams, body: IntegrationAccountAgreement, o?: RequestOptions): Promise<unknown>;
  integrationAccountCertificatesList(p: IntegrationAccountCertificatesListParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountCertificatesDelete(p: CertificateParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountCertificatesGet(p: CertificateParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountCertificatesCreateOrUpdate(p: CertificateParams, body: IntegrationAccountCertificate, o?: RequestOptions): Promise<unknown>;
  integrationAccountMapsList(p: IntegrationAccountMapsListParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountMapsDelete(p: MapParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountMapsGet(p: MapParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountMapsCreateOrUpdate(p: MapParams, body: IntegrationAccountMap, o?: RequestOptions): Promise<unknown>;
  integrationAccountPartnersList(p: IntegrationAccountPartnersListParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountPartnersDelete(p: PartnerParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountPartnersGet(p: PartnerParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountPartnersCreateOrUpdate(p: PartnerParams, body: IntegrationAccountPartner, o?: RequestOptions): Promise<unknown>;
  integrationAccountSchemasList(p: IntegrationAccountSchemasListParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountSchemasDelete(p: SchemaParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountSchemasGet(p: SchemaParams, o?: RequestOptions): Promise<unknown>;
  integrationAccountSchemasCreateOrUpdate(p: SchemaParams, body: IntegrationAccountSchema, o?: RequestOptions): Promise<unknown>;
}

/** Typed client for the Azure Logic Apps Resource Provider. */
export class OrchidClient extends BaseClient {
  constructor(options: ClientOptions = {}) {
    super(options);
    installOperations(this, (operationId, input, arg2, arg3) =>
      operationOf(this, operationId, input, arg2, arg3)
    );
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
