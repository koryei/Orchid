/**
 * Typed method surface of the LetMC API v2 free tier SDK.
 *
 * Every method is one line of table dispatch: the operation id selects the
 * endpoint row and the transport from `@factory/core` does the rest.
 */
import { KitClient } from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/transport";
import type {
  AdvertisedSalesParams,
  AdvertisedTenancyBetweenDatesParams,
  AdvertisedTenancyParams,
  ClientOptions,
  PagedResults,
  RequestOptions,
} from "@factory/core/kits/apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger/params";
import type {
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

/** Paging parameters accepted by every collection endpoint. */
export interface PagingParams {
  offset: number;
  count: number;
}

/** Typed client for the LetMC API v2 free tier. */
export class OrchidClient extends KitClient {
  /** `GET /v2/tier1/{shortName}/area/areas` */
  async getAreas(params: PagingParams, options: RequestOptions = {}): Promise<PagedResults<AreaModel>> {
    return this.callOperation("AreaController_areas", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/area/areas/{areaID}` */
  async getArea(areaID: string, options: RequestOptions = {}): Promise<AreaModel> {
    return this.callOperation("AreaController_area", { areaID }, options);
  }

  /** `GET /v2/tier1/{shortName}/branch/branches` */
  async getBranches(params: PagingParams, options: RequestOptions = {}): Promise<PagedResults<BranchModel>> {
    return this.callOperation("BranchController_branches", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/branch/branches/{branchID}` */
  async getBranch(branchID: string, options: RequestOptions = {}): Promise<BranchModel> {
    return this.callOperation("BranchController_branch", { branchID }, options);
  }

  /** `GET /v2/tier1/{shortName}/company` */
  async getCompany(options: RequestOptions = {}): Promise<CompanyModel> {
    return this.callOperation("CompanyController_GetCompany", {}, options);
  }

  /** `GET /v2/tier1/{shortName}/county/counties` */
  async getCounties(params: PagingParams, options: RequestOptions = {}): Promise<PagedResults<CountyModel>> {
    return this.callOperation("CountyController_counties", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/county/counties/{countyID}` */
  async getCounty(countyID: string, options: RequestOptions = {}): Promise<CountyModel> {
    return this.callOperation("CountyController_county", { countyID }, options);
  }

  /** `GET /v2/tier1/{shortName}/county/counties/{countyID}/branches` */
  async getCountyBranches(
    countyID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<BranchModel>> {
    return this.callOperation("CountyController_GetCountiesBranches", { countyID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/diary/allocations` */
  async getDiaryAllocations(
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<DiaryAllocationModel>> {
    return this.callOperation("DiaryController_allocations", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/diary/allocations/{diaryAllocationID}` */
  async getDiaryAllocation(diaryAllocationID: string, options: RequestOptions = {}): Promise<DiaryAllocationModel> {
    return this.callOperation("DiaryController_allocation", { diaryAllocationID }, options);
  }

  /** `GET /v2/tier1/{shortName}/diary/appointments` */
  async getDiaryAppointments(
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<DiaryAppointmentModel>> {
    return this.callOperation("DiaryController_appointments", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/diary/appointments/{diaryAppointmentID}` */
  async getDiaryAppointment(diaryAppointmentID: string, options: RequestOptions = {}): Promise<DiaryAppointmentModel> {
    return this.callOperation("DiaryController_appointment", { diaryAppointmentID }, options);
  }

  /** `GET /v2/tier1/{shortName}/diary/appointmenttypes` */
  async getDiaryAppointmentTypes(
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<DiaryAppointmentTypeModel>> {
    return this.callOperation("DiaryController_appointmentTypes", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}` */
  async getDiaryAppointmentType(
    diaryAppointmentTypeID: string,
    options: RequestOptions = {}
  ): Promise<DiaryAppointmentTypeModel> {
    return this.callOperation("DiaryController_appointmentType", { diaryAppointmentTypeID }, options);
  }

  /** `GET /v2/tier1/{shortName}/lettings/advertised` */
  async getAdvertisedTenancies(
    params: AdvertisedTenancyParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<TenancyModel>> {
    return this.callOperation("LettingsController_GetAdvertised", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/lettings/advertisedbetweendates` */
  async getAdvertisedTenanciesBetweenDates(
    params: AdvertisedTenancyBetweenDatesParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<TenancyModel>> {
    return this.callOperation("LettingsController_GetAdvertisedBetweenDates", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/lettings/tenancies` */
  async getTenancies(params: PagingParams, options: RequestOptions = {}): Promise<PagedResults<TenancyModel>> {
    return this.callOperation("LettingsController_tenancies", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/lettings/tenancies/{tenancyID}` */
  async getTenancy(tenancyID: string, options: RequestOptions = {}): Promise<TenancyModel> {
    return this.callOperation("LettingsController_tenancy", { tenancyID }, options);
  }

  /** `GET /v2/tier1/{shortName}/lettings/tenancies/{tenancyID}/brochure` */
  async getTenancyBrochure(tenancyID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.callOperation("LettingsController_GetTenancyBrochure", { tenancyID }, options);
  }

  /** `GET /v2/tier1/{shortName}/photo/photos` */
  async getPhotos(params: PagingParams, options: RequestOptions = {}): Promise<PagedResults<PhotoModel>> {
    return this.callOperation("PhotoController_photos", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/photo/photos/{photoID}` */
  async getPhoto(photoID: string, options: RequestOptions = {}): Promise<PhotoModel> {
    return this.callOperation("PhotoController_photo", { photoID }, options);
  }

  /** `GET /v2/tier1/{shortName}/photos/photo/{photoID}/download` */
  async downloadPhoto(
    photoID: string,
    params: { width?: number; height?: number } = {},
    options: RequestOptions = {}
  ): Promise<Record<string, unknown>> {
    return this.callOperation("PhotoController_GetPhotoDownload", { photoID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/property/properties` */
  async getProperties(params: PagingParams, options: RequestOptions = {}): Promise<PagedResults<PropertyModel>> {
    return this.callOperation("PropertyController_properties", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}` */
  async getProperty(propertyID: string, options: RequestOptions = {}): Promise<PropertyModel> {
    return this.callOperation("PropertyController_property", { propertyID }, options);
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}/facilities` */
  async getPropertyFacilities(
    propertyID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<PropertyFacilityModel>> {
    return this.callOperation("PropertyController_GetPropertiesFacilities", { propertyID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}/photos` */
  async getPropertyPhotos(
    propertyID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<PhotoModel>> {
    return this.callOperation("PropertyController_GetPropertiesPhotos", { propertyID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}/rooms` */
  async getPropertyRooms(
    propertyID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<PropertyRoomModel>> {
    return this.callOperation("PropertyController_GetPropertiesRooms", { propertyID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/property/properties/{propertyID}/tenancies` */
  async getPropertyTenancies(
    propertyID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<TenancyModel>> {
    return this.callOperation("PropertyController_GetPropertiesTenancies", { propertyID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eer` */
  async downloadPropertyEer(propertyStructureID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.callOperation("PropertyController_GetPropertyEERDownload", { propertyStructureID }, options);
  }

  /** `GET /v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eir` */
  async downloadPropertyEir(propertyStructureID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.callOperation("PropertyController_GetPropertyEIRDownload", { propertyStructureID }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/advertisedsales` */
  async getAdvertisedSales(
    params: AdvertisedSalesParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<SalesInstructionModel>> {
    return this.callOperation("SalesController_GetAdvertisedSales", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/reports/eer/{salesInstructionID}` */
  async downloadSalesEer(salesInstructionID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.callOperation("SalesController_GetEER", { salesInstructionID }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/reports/eir/{salesInstructionID}` */
  async downloadSalesEir(salesInstructionID: string, options: RequestOptions = {}): Promise<Record<string, unknown>> {
    return this.callOperation("SalesController_GetEIR", { salesInstructionID }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/salesfeaturetypes` */
  async getSalesFeatureTypes(params: PagingParams, options: RequestOptions = {}): Promise<PagedResults<SalesFeatureTypeModel>> {
    return this.callOperation("SalesController_salesFeatureTypes", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}` */
  async getSalesFeatureType(salesFeatureTypeID: string, options: RequestOptions = {}): Promise<SalesFeatureTypeModel> {
    return this.callOperation("SalesController_salesFeatureType", { salesFeatureTypeID }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions` */
  async getSalesInstructions(
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<SalesInstructionModel>> {
    return this.callOperation("SalesController_salesInstructions", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}` */
  async getSalesInstruction(salesInstructionID: string, options: RequestOptions = {}): Promise<SalesInstructionModel> {
    return this.callOperation("SalesController_salesInstruction", { salesInstructionID }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/features` */
  async getSalesInstructionFeatures(
    salesInstructionID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<SalesFeatureModel>> {
    return this.callOperation("SalesController_GetSalesInstructionsFeatures", { salesInstructionID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans` */
  async getSalesInstructionFloorPlans(
    salesInstructionID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<PhotoModel>> {
    return this.callOperation("SalesController_GetSalesInstructionsFloorPlans", { salesInstructionID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/photos` */
  async getSalesInstructionPhotos(
    salesInstructionID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<PhotoModel>> {
    return this.callOperation("SalesController_GetSalesInstructionsPhotos", { salesInstructionID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms` */
  async getSalesInstructionRooms(
    salesInstructionID: string,
    params: PagingParams,
    options: RequestOptions = {}
  ): Promise<PagedResults<PropertyRoomModel>> {
    return this.callOperation("SalesController_GetSalesInstructionsRooms", { salesInstructionID, ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/staff/staff` */
  async getStaff(params: PagingParams, options: RequestOptions = {}): Promise<PagedResults<ApplicationStaffModel>> {
    return this.callOperation("StaffController_staff", { ...params }, options);
  }

  /** `GET /v2/tier1/{shortName}/staff/staff/{applicationStaffID}` */
  async getApplicationStaff(applicationStaffID: string, options: RequestOptions = {}): Promise<ApplicationStaffModel> {
    return this.callOperation("StaffController_applicationStaff", { applicationStaffID }, options);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}
