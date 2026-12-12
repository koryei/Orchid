/**
 * The complete operation table of the LetMC API v2 free tier.
 *
 * Each entry is `[mcp tool name, "<METHOD> <path template> <operationId> <query,names>"]`.
 * The SDK endpoint manifest, the typed client methods and the MCP tool
 * catalogue are all derived from this one table.
 */
import { parseRow, type Row } from "../../sdk-table";

/** One operation: its MCP tool name plus its parsed endpoint row. */
export interface OperationRow extends Row {
  readonly t: string;
}

const TABLE: readonly (readonly [string, string])[] = [
  ["list_areas", "GET /v2/tier1/{shortName}/area/areas AreaController_areas offset,count"],
  ["get_area", "GET /v2/tier1/{shortName}/area/areas/{areaID} AreaController_area"],
  ["list_branches", "GET /v2/tier1/{shortName}/branch/branches BranchController_branches offset,count"],
  ["get_branch", "GET /v2/tier1/{shortName}/branch/branches/{branchID} BranchController_branch"],
  ["get_company", "GET /v2/tier1/{shortName}/company CompanyController_GetCompany"],
  ["list_counties", "GET /v2/tier1/{shortName}/county/counties CountyController_counties offset,count"],
  ["get_county", "GET /v2/tier1/{shortName}/county/counties/{countyID} CountyController_county"],
  [
    "list_county_branches",
    "GET /v2/tier1/{shortName}/county/counties/{countyID}/branches CountyController_GetCountiesBranches offset,count",
  ],
  ["list_diary_allocations", "GET /v2/tier1/{shortName}/diary/allocations DiaryController_allocations offset,count"],
  [
    "get_diary_allocation",
    "GET /v2/tier1/{shortName}/diary/allocations/{diaryAllocationID} DiaryController_allocation",
  ],
  [
    "list_diary_appointments",
    "GET /v2/tier1/{shortName}/diary/appointments DiaryController_appointments offset,count",
  ],
  [
    "get_diary_appointment",
    "GET /v2/tier1/{shortName}/diary/appointments/{diaryAppointmentID} DiaryController_appointment",
  ],
  [
    "list_diary_appointment_types",
    "GET /v2/tier1/{shortName}/diary/appointmenttypes DiaryController_appointmentTypes offset,count",
  ],
  [
    "get_diary_appointment_type",
    "GET /v2/tier1/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID} DiaryController_appointmentType",
  ],
  [
    "search_advertised_tenancies",
    "GET /v2/tier1/{shortName}/lettings/advertised LettingsController_GetAdvertised branchID,offset,count,areaID,rentMinimum,rentMaximum,maximumTenants,wantSharedProperties,wantStudentProperties",
  ],
  [
    "search_advertised_tenancies_between_dates",
    "GET /v2/tier1/{shortName}/lettings/advertisedbetweendates LettingsController_GetAdvertisedBetweenDates branchID,offset,count,rangeStartDate,rangeEndDate,areaID,rentMinimum,rentMaximum,maximumTenants,wantSharedProperties,wantStudentProperties",
  ],
  ["list_tenancies", "GET /v2/tier1/{shortName}/lettings/tenancies LettingsController_tenancies offset,count"],
  [
    "get_tenancy",
    "GET /v2/tier1/{shortName}/lettings/tenancies/{tenancyID} LettingsController_tenancy",
  ],
  [
    "download_tenancy_brochure",
    "GET /v2/tier1/{shortName}/lettings/tenancies/{tenancyID}/brochure LettingsController_GetTenancyBrochure",
  ],
  ["list_photos", "GET /v2/tier1/{shortName}/photo/photos PhotoController_photos offset,count"],
  ["get_photo", "GET /v2/tier1/{shortName}/photo/photos/{photoID} PhotoController_photo"],
  [
    "download_photo",
    "GET /v2/tier1/{shortName}/photos/photo/{photoID}/download PhotoController_GetPhotoDownload width,height",
  ],
  ["list_properties", "GET /v2/tier1/{shortName}/property/properties PropertyController_properties offset,count"],
  [
    "get_property",
    "GET /v2/tier1/{shortName}/property/properties/{propertyID} PropertyController_property",
  ],
  [
    "list_property_facilities",
    "GET /v2/tier1/{shortName}/property/properties/{propertyID}/facilities PropertyController_GetPropertiesFacilities offset,count",
  ],
  [
    "list_property_photos",
    "GET /v2/tier1/{shortName}/property/properties/{propertyID}/photos PropertyController_GetPropertiesPhotos offset,count",
  ],
  [
    "list_property_rooms",
    "GET /v2/tier1/{shortName}/property/properties/{propertyID}/rooms PropertyController_GetPropertiesRooms offset,count",
  ],
  [
    "list_property_tenancies",
    "GET /v2/tier1/{shortName}/property/properties/{propertyID}/tenancies PropertyController_GetPropertiesTenancies offset,count",
  ],
  [
    "download_property_eer",
    "GET /v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eer PropertyController_GetPropertyEERDownload",
  ],
  [
    "download_property_eir",
    "GET /v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eir PropertyController_GetPropertyEIRDownload",
  ],
  [
    "search_advertised_sales",
    "GET /v2/tier1/{shortName}/sales/advertisedsales SalesController_GetAdvertisedSales branchID,offset,count,onlyDevelopement,onlyInvestements,minimumPrice,maximumPrice,minimumBeds,minimumBathrooms,minimumEnsuites,minimumToilets,minimumReception",
  ],
  [
    "download_sales_eer",
    "GET /v2/tier1/{shortName}/sales/reports/eer/{salesInstructionID} SalesController_GetEER",
  ],
  [
    "download_sales_eir",
    "GET /v2/tier1/{shortName}/sales/reports/eir/{salesInstructionID} SalesController_GetEIR",
  ],
  [
    "list_sales_feature_types",
    "GET /v2/tier1/{shortName}/sales/salesfeaturetypes SalesController_salesFeatureTypes offset,count",
  ],
  [
    "get_sales_feature_type",
    "GET /v2/tier1/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID} SalesController_salesFeatureType",
  ],
  [
    "list_sales_instructions",
    "GET /v2/tier1/{shortName}/sales/salesinstructions SalesController_salesInstructions offset,count",
  ],
  [
    "get_sales_instruction",
    "GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID} SalesController_salesInstruction",
  ],
  [
    "list_sales_instruction_features",
    "GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/features SalesController_GetSalesInstructionsFeatures offset,count",
  ],
  [
    "list_sales_instruction_floor_plans",
    "GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans SalesController_GetSalesInstructionsFloorPlans offset,count",
  ],
  [
    "list_sales_instruction_photos",
    "GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/photos SalesController_GetSalesInstructionsPhotos offset,count",
  ],
  [
    "list_sales_instruction_rooms",
    "GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms SalesController_GetSalesInstructionsRooms offset,count",
  ],
  ["list_staff", "GET /v2/tier1/{shortName}/staff/staff StaffController_staff offset,count"],
  [
    "get_application_staff",
    "GET /v2/tier1/{shortName}/staff/staff/{applicationStaffID} StaffController_applicationStaff",
  ],
];

/** Every operation of the OpenAPI document, in document order. */
export const ROWS: readonly OperationRow[] = TABLE.map(([toolName, line]) => ({
  t: toolName,
  ...parseRow(line),
}));

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS = ROWS.map((row) => ({
  method: row.m,
  path: row.p,
  operationId: row.n,
}));

/** Only the query parameter names a row declares (fragment keys included). */
export function rowQueryNames(row: Row): string[] {
  const hashAt = row.p.indexOf("#");
  const names = [...(row.q ?? [])];
  if (hashAt >= 0) {
    for (const key of row.p.slice(hashAt + 1).split("&")) {
      if (key.length > 0) {
        names.push(key);
      }
    }
  }
  return names;
}
