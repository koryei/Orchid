/**
 * The shared surface this SDK re-exports from its kit in `@factory/core`:
 * the error type and transport base, the endpoint manifest, the hardening
 * helpers, the option types and the response models.
 */
export { ApiError, KitClient } from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/transport";
export { SDK_ENDPOINTS } from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/rows";
export {
  assertSafeKey,
  assertSafePayload,
  redactSecrets,
  sanitizeHeaderName,
  sanitizeHeaderValue,
  sanitizePathParam,
} from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/guards";
export type {
  AdvertisedSalesParams,
  AdvertisedTenancyBetweenDatesParams,
  AdvertisedTenancyParams,
  ClientOptions,
  EndpointSpec,
  FetchLike,
  PagedResults,
  QueryValue,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/params";
export type {
  ApplicationStaffModel,
  AreaModel,
  BranchModel,
  CompanyModel,
  CountyModel,
  DiaryAllocationModel,
  DiaryAppointmentModel,
  DiaryAppointmentTypeModel,
  PhotoModel,
  PropertyFacilityModel,
  PropertyModel,
  PropertyRoomModel,
  SalesFeatureModel,
  SalesFeatureTypeModel,
  SalesInstructionModel,
  TenancyModel,
} from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/models";
