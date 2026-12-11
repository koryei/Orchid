/**
 * Compact route table for the Labs64 NetLicensing RESTful API.
 *
 * Each operation is one `METHOD path operationId` triple; the SDK derives its
 * method names and path parameters from this single source of truth.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const ROUTES =
  "GET /license listLicenses;POST /license createLicense;DELETE /license/{licenseNumber} deleteLicense;GET /license/{licenseNumber} getLicense;POST /license/{licenseNumber} updateLicense;GET /licensee listLicensees;POST /licensee createLicensee;DELETE /licensee/{licenseeNumber} deleteLicensee;GET /licensee/{licenseeNumber} getLicensee;POST /licensee/{licenseeNumber} updateLicensee;POST /licensee/{licenseeNumber}/transfer transferLicenses;POST /licensee/{licenseeNumber}/validate validateLicensee;GET /licensetemplate listLicenseTemplates;POST /licensetemplate createLicenseTemplate;DELETE /licensetemplate/{licenseTemplateNumber} deleteLicenseTemplate;GET /licensetemplate/{licenseTemplateNumber} getLicenseTemplate;POST /licensetemplate/{licenseTemplateNumber} updateLicenseTemplate;GET /paymentmethod listPaymentMethods;GET /paymentmethod/{paymentMethodNumber} getPaymentMethod;POST /paymentmethod/{paymentMethodNumber} updatePaymentMethod;GET /product listProducts;POST /product createProduct;DELETE /product/{productNumber} deleteProduct;GET /product/{productNumber} getProduct;POST /product/{productNumber} updateProduct;GET /productmodule listProductModules;POST /productmodule createProductModule;DELETE /productmodule/{productModuleNumber} deleteProductModule;GET /productmodule/{productModuleNumber} getProductModule;POST /productmodule/{productModuleNumber} updateProductModule;GET /token listTokens;POST /token createToken;DELETE /token/{tokenNumber} deleteToken;GET /token/{tokenNumber} getToken;GET /transaction listTransactions;POST /transaction createTransaction;GET /transaction/{transactionNumber} getTransaction;POST /transaction/{transactionNumber} updateTransaction;GET /utility/licenseTypes licenseTypes;GET /utility/licensingModels licensingModels";

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.split(";").map((entry) => {
  const [method, path, operationId] = entry.split(" ");
  return { method: method ?? "", path: path ?? "", operationId: operationId ?? "" };
});
