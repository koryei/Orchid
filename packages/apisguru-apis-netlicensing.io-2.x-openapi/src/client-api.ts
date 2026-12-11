/**
 * Typed method surface of {@link NetLicensingClient}, one signature per
 * OpenAPI operation. Declaration-only: the implementations are generated from
 * the compact route table in `./routes` at module load.
 */
import type { NetLicensingEnvelope, RequestOptions } from "./client";

/** Parameters of `POST /license`. */
export type LicenseCreateParams = {
  licenseeNumber: string;
  licenseTemplateNumber: string;
  active: boolean;
  number?: string;
  name?: string;
  parentfeature?: string;
  quantity?: string;
  usedQuantity?: string;
  startDate?: string;
  timeVolume?: string;
  timeVolumePeriod?: string;
  price?: number;
  currency?: string;
  hidden?: boolean;
};

/** Parameters of `POST /license/{licenseNumber}`. */
export type LicenseUpdateParams = {
  active?: boolean;
  number?: string;
  name?: string;
  parentfeature?: string;
  quantity?: string;
  usedQuantity?: string;
  startDate?: string;
  timeVolume?: string;
  timeVolumePeriod?: string;
  price?: number;
  currency?: string;
  hidden?: boolean;
};

/** Parameters of `POST /licensee`. */
export type LicenseeCreateParams = {
  productNumber: string;
  active: boolean;
  number?: string;
  name?: string;
  markedForTransfer?: boolean;
};

/** Parameters of `POST /licensee/{licenseeNumber}`. */
export type LicenseeUpdateParams = {
  active?: boolean;
  number?: string;
  name?: string;
  markedForTransfer?: boolean;
};

/** Parameters of `POST /licensee/{licenseeNumber}/transfer`. */
export type LicenseeTransferParams = { sourceLicenseeNumber: string };

/** Parameters of `POST /licensee/{licenseeNumber}/validate`. */
export type LicenseeValidateParams = {
  action?: "checkOut" | "checkIn";
  licenseeName?: string;
  nodeSecret?: string;
  productModuleNumber?: string;
  productNumber?: string;
  sessionId?: string;
};

/** Parameters of `POST /licensetemplate`. */
export type LicenseTemplateCreateParams = {
  productModuleNumber: string;
  name: string;
  active: boolean;
  licenseType: string;
  automatic?: boolean;
  currency?: string;
  hidden?: boolean;
  hideLicenses?: boolean;
  maxSessions?: string;
  number?: string;
  price?: number;
  quantity?: string;
  quota?: string;
  timeVolume?: string;
  timeVolumePeriod?: string;
};

/** Parameters of `POST /licensetemplate/{licenseTemplateNumber}`. */
export type LicenseTemplateUpdateParams = {
  name?: string;
  active?: boolean;
  licenseType?: string;
  automatic?: boolean;
  currency?: string;
  hidden?: boolean;
  hideLicenses?: boolean;
  maxSessions?: string;
  number?: string;
  price?: number;
  quantity?: string;
  quota?: string;
  timeVolume?: string;
  timeVolumePeriod?: string;
};

/** Parameters of `POST /paymentmethod/{paymentMethodNumber}`. */
export type PaymentMethodUpdateParams = { active?: boolean; "paypal.subject"?: string };

/** Parameters of `POST /product`. */
export type ProductCreateParams = {
  active: boolean;
  name: string;
  version: string;
  number?: string;
  description?: string;
  licenseeAutoCreate?: boolean;
  licensingInfo?: string;
  vatMode?: "GROSS" | "NET";
};

/** Parameters of `POST /product/{productNumber}`. */
export type ProductUpdateParams = {
  active?: boolean;
  name?: string;
  version?: string;
  number?: string;
  description?: string;
  licenseeAutoCreate?: boolean;
  licensingInfo?: string;
  vatMode?: "GROSS" | "NET";
};

/** Parameters of `POST /productmodule`. */
export type ProductModuleCreateParams = {
  productNumber: string;
  active: boolean;
  name: string;
  licensingModel: string;
  number?: string;
  licenseTemplate?: readonly string[];
  nodeSecretMode?: readonly string[];
  maxCheckoutValidity?: number;
  redThreshold?: number;
  yellowThreshold?: number;
};

/** Parameters of `POST /productmodule/{productModuleNumber}`. */
export type ProductModuleUpdateParams = {
  active?: boolean;
  name?: string;
  licensingModel?: string;
  number?: string;
  licenseTemplate?: readonly string[];
  nodeSecretMode?: readonly string[];
  maxCheckoutValidity?: number;
  redThreshold?: number;
  yellowThreshold?: number;
};

/** Parameters of `POST /token`. */
export type TokenCreateParams = {
  tokenType: "DEFAULT" | "SHOP" | "APIKEY";
  action?: "licenseeLogin";
  apiKeyRole?:
    | "ROLE_APIKEY_LICENSEE"
    | "ROLE_APIKEY_ANALYTICS"
    | "ROLE_APIKEY_OPERATION"
    | "ROLE_APIKEY_MAINTENANCE"
    | "ROLE_APIKEY_ADMIN";
  cancelURL?: string;
  cancelURLTitle?: string;
  licenseTemplateNumber?: string;
  licenseeNumber?: string;
  predefinedShoppingItem?: string;
  privateKey?: string;
  productNumber?: string;
  successURL?: string;
  successURLTitle?: string;
  type?: "ACTION";
};

/** Parameters of `POST /transaction`. */
export type TransactionCreateParams = {
  active: boolean;
  status: "CANCELLED" | "CLOSED" | "PENDING";
  source: "SHOP";
  dateClosed?: string;
  dateCreated?: string;
  licenseeNumber?: string;
  number?: string;
  paymentMethod?: string;
};

/** Parameters of `POST /transaction/{transactionNumber}`. */
export type TransactionUpdateParams = {
  active?: boolean;
  status?: "CANCELLED" | "CLOSED" | "PENDING";
  source?: "SHOP";
  dateClosed?: string;
  dateCreated?: string;
  number?: string;
  paymentMethod?: string;
};

/** Declarative shape of every operation method (merged into the client). */
export interface ClientApi {
  listLicenses(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  createLicense(body: LicenseCreateParams, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  getLicense(licenseNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  updateLicense(
    licenseNumber: string,
    body: LicenseUpdateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  deleteLicense(licenseNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  listLicensees(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  createLicensee(body: LicenseeCreateParams, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  getLicensee(licenseeNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  updateLicensee(
    licenseeNumber: string,
    body: LicenseeUpdateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  deleteLicensee(
    licenseeNumber: string,
    forceCascade?: boolean,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  transferLicenses(
    licenseeNumber: string,
    body: LicenseeTransferParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  validateLicensee(
    licenseeNumber: string,
    body?: LicenseeValidateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  listLicenseTemplates(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  createLicenseTemplate(
    body: LicenseTemplateCreateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  getLicenseTemplate(licenseTemplateNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  updateLicenseTemplate(
    licenseTemplateNumber: string,
    body: LicenseTemplateUpdateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  deleteLicenseTemplate(
    licenseTemplateNumber: string,
    forceCascade?: boolean,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  listPaymentMethods(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  getPaymentMethod(paymentMethodNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  updatePaymentMethod(
    paymentMethodNumber: string,
    body: PaymentMethodUpdateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  listProducts(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  createProduct(body: ProductCreateParams, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  getProduct(productNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  updateProduct(
    productNumber: string,
    body: ProductUpdateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  deleteProduct(productNumber: string, forceCascade?: boolean, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  listProductModules(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  createProductModule(body: ProductModuleCreateParams, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  getProductModule(productModuleNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  updateProductModule(
    productModuleNumber: string,
    body: ProductModuleUpdateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  deleteProductModule(
    productModuleNumber: string,
    forceCascade?: boolean,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  listTokens(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  createToken(body: TokenCreateParams, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  getToken(tokenNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  deleteToken(tokenNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  listTransactions(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  createTransaction(body: TransactionCreateParams, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  getTransaction(transactionNumber: string, options?: RequestOptions): Promise<NetLicensingEnvelope>;
  updateTransaction(
    transactionNumber: string,
    body: TransactionUpdateParams,
    options?: RequestOptions
  ): Promise<NetLicensingEnvelope>;
  licenseTypes(options?: RequestOptions): Promise<NetLicensingEnvelope>;
  licensingModels(options?: RequestOptions): Promise<NetLicensingEnvelope>;
}
