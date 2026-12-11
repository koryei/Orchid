/**
 * Endpoint table, part 1 of 2.
 *
 * One row per OpenAPI operation: `"<METHOD> <path> <operationId>"`.
 * Rows are parsed once in `client.ts` into `SDK_ENDPOINTS`, which feeds both
 * the SDK method generator and the semantic MCP tool catalogue.
 */
export const PART_1 = [
  "GET /api/v1/company/announcement/{id} CompanyAnnouncement",
  "POST /api/v1/company/deepsearch/isin CompanyDeepsearchISIN",
  "GET /api/v1/company/deepsearch/lei/{number} CompanyDeepsearchLEI",
  "GET /api/v1/company/deepsearch/name/{country}/{name} CompanyDeepsearchName",
  "GET /api/v1/company/deepsearch/number/{country}/{number} CompanyDeepsearchNumber",
  "GET /api/v1/company/monitoring/changeTypes CompanyMonitorChangeTypesList",
  "GET /api/v1/company/monitoring/list CompanyMonitorList",
  "GET /api/v1/company/monitoring/list/{id} CompanyMonitorId",
  "POST /api/v1/company/monitoring/register/{id} CompanyMonitorRegister",
  "POST /api/v1/company/monitoring/unregister/{id} CompanyMonitorUnregister",
  "GET /api/v1/company/notification/list CompanyNotificationList",
  "GET /api/v1/company/notification/list/{id} CompanyNotificationId",
  "POST /api/v1/company/notification/register/{id} CompanyNotificationRegister",
  "POST /api/v1/company/notification/unregister/{id} CompanyNotificationUnregister",
  "GET /api/v1/company/search/name/{country}/{name} CompanySearchName",
  "GET /api/v1/company/search/number/{country}/{number} CompanySearchNumber",
  "POST /api/v1/company/search/{country} CompanyAlternativeSearch",
  "GET /api/v1/company/{id}/announcements CompanyIdAnnouncements",
  "GET /api/v1/company/{id}/super/{country} CompanyIdSuper",
  "GET /api/v1/company/{id}/{dataset} CompanyIdDataset",
  "GET /api/v1/ein-verification/basic-check EinVerificationBasic",
  "GET /api/v1/ein-verification/comprehensive-check EinVerificationComprehensive",
  "GET /api/v1/ein-verification/lookup EinVerificationLookup",
  "POST /api/v1/iban-verification/check-iban IbanBasic",
  "POST /api/v1/iban-verification/comprehensive-check-iban IbanComprehensive",
  "POST /api/v1/nif-verification/basic-check/{country} NifBasic",
  "POST /api/v1/nif-verification/comprehensive-check/{country} NifComprehensive",
] as const;
