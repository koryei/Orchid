import { z } from "zod";
import { ApiError, OrchidClient, assertSafePayload, redactSecrets, type ClientOptions } from "./client";

/** Text content block returned by an MCP tool handler. */
export interface McpTextContent {
  readonly type: "text";
  readonly text: string;
}

/** Result envelope returned by an MCP tool handler. */
export interface McpToolResult {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
}

/** A semantic MCP tool bound to one OpenAPI operation. */
export interface McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the LetMC API v2 free tier. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-letmc.com-free-tier-v2-free-tier-swagger";
const SERVER_VERSION = "0.0.1";

/** Maximum accepted length for any identifier or free-text string input. */
const MAX_STRING_LENGTH = 256;

/** Longest accepted RFC 3339 date-time string. */
const MAX_DATE_LENGTH = 64;

const offsetField = z.number().int().min(0).describe("The index of the first item to return");
const countField = z.number().int().min(1).max(1000).describe("The maximum number of items to return (up to 1000)");

const emptySchema = z.object({}).strict();
const pagedSchema = z.object({ offset: offsetField, count: countField }).strict();

/**
 * Bounded identifier field. The explicit maximum keeps hostile multi-megabyte
 * or deeply repeated inputs from reaching the SDK or the network.
 */
function idField(description: string): z.ZodString {
  return z.string().min(1).max(MAX_STRING_LENGTH).describe(description);
}

function dateField(description: string): z.ZodString {
  return z.string().min(1).max(MAX_DATE_LENGTH).describe(description);
}

/** Serialise a tool payload; an empty (204) body is rendered as `null`. */
function textResult(data: unknown): McpToolResult {
  const serialised = data === undefined ? "null" : typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text: redactSecrets(serialised) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const safeMessage = redactSecrets(message);
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${safeMessage}` : safeMessage }],
    isError: true,
  };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    const candidate = input === undefined ? {} : input;
    assertSafePayload(candidate);
    parsed = schema.parse(candidate);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny>(
  name: string,
  description: string,
  path: string,
  operationId: string,
  inputSchema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    name,
    description,
    method: "GET",
    path,
    operationId,
    inputSchema,
    handler: (input) => run(inputSchema, input, execute),
  };
}

const areaIDSchema = z.object({ areaID: idField("The unique ID of the Area") }).strict();
const branchIDSchema = z.object({ branchID: idField("The unique ID of the Branch") }).strict();
const countyIDSchema = z.object({ countyID: idField("The unique ID of the County") }).strict();
const countyBranchesSchema = z
  .object({ countyID: idField("The unique ID of the County"), offset: offsetField, count: countField })
  .strict();
const allocationIDSchema = z.object({ diaryAllocationID: idField("The unique ID of the DiaryAllocation") }).strict();
const appointmentIDSchema = z.object({ diaryAppointmentID: idField("The unique ID of the DiaryAppointment") }).strict();
const appointmentTypeIDSchema = z
  .object({ diaryAppointmentTypeID: idField("The unique ID of the DiaryAppointmentType") })
  .strict();
const tenancyIDSchema = z.object({ tenancyID: idField("The unique ID of the Tenancy") }).strict();
const photoIDSchema = z.object({ photoID: idField("The unique ID of the Photo") }).strict();
const photoDownloadSchema = z
  .object({
    photoID: idField("The unique ID of the photo on the property"),
    width: z.number().int().positive().optional().describe("An optional image width"),
    height: z.number().int().positive().optional().describe("An optional image height"),
  })
  .strict();
const propertyIDSchema = z.object({ propertyID: idField("The unique ID of the Property") }).strict();
const propertyPagedSchema = z
  .object({ propertyID: idField("The unique ID of the Property"), offset: offsetField, count: countField })
  .strict();
const propertyStructureIDSchema = z
  .object({ propertyStructureID: idField("The unique ID of the property structure") })
  .strict();
const salesInstructionIDSchema = z
  .object({ salesInstructionID: idField("The unique ID of the SalesInstruction") })
  .strict();
const salesInstructionPagedSchema = z
  .object({
    salesInstructionID: idField("The unique ID of the SalesInstruction"),
    offset: offsetField,
    count: countField,
  })
  .strict();
const salesFeatureTypeIDSchema = z
  .object({ salesFeatureTypeID: idField("The unique ID of the SalesFeatureType") })
  .strict();
const applicationStaffIDSchema = z
  .object({ applicationStaffID: idField("The unique ID of the ApplicationStaff") })
  .strict();

const tenancySearchFields = {
  branchID: idField("The unique ID of the Branch"),
  offset: offsetField,
  count: countField,
  areaID: idField("The unique ID of the Area").optional(),
  rentMinimum: z.number().optional().describe("The minimum advertised rent to search for"),
  rentMaximum: z.number().optional().describe("The maximum advertised rent to search for"),
  maximumTenants: z.number().int().optional().describe("The maximum number of tenants a property can accommodate"),
  wantSharedProperties: z.boolean().optional().describe("Search for shared properties?"),
  wantStudentProperties: z.boolean().optional().describe("Search for student properties?"),
};

const advertisedTenanciesSchema = z.object(tenancySearchFields).strict();
const advertisedTenanciesBetweenDatesSchema = z
  .object({
    ...tenancySearchFields,
    rangeStartDate: dateField("The date to search from (RFC 3339 date-time)"),
    rangeEndDate: dateField("The date to search to (RFC 3339 date-time)"),
  })
  .strict();

const advertisedSalesSchema = z
  .object({
    branchID: idField("The unique ID of the Branch"),
    offset: offsetField,
    count: countField,
    onlyDevelopement: z.boolean().describe("Show only development properties?"),
    onlyInvestements: z.boolean().describe("Show only investment properties?"),
    minimumPrice: z.number().optional().describe("The minimum price to search for"),
    maximumPrice: z.number().optional().describe("The maximum price to search for"),
    minimumBeds: z.number().int().optional().describe("The minimum beds to search for"),
    minimumBathrooms: z.number().int().optional().describe("The minimum bathrooms to search for"),
    minimumEnsuites: z.number().int().optional().describe("The minimum ensuite bathrooms to search for"),
    minimumToilets: z.number().int().optional().describe("The minimum toilets to search for"),
    minimumReception: z.number().int().optional().describe("The minimum reception rooms to search for"),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      "list_areas",
      "A collection of all the areas for a company from GET /v2/tier1/{shortName}/area/areas.",
      "/v2/tier1/{shortName}/area/areas",
      "AreaController_areas",
      pagedSchema,
      async (p) => client.getAreas({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_area",
      "Get a specific area given its unique Object ID (OID) from GET /v2/tier1/{shortName}/area/areas/{areaID}.",
      "/v2/tier1/{shortName}/area/areas/{areaID}",
      "AreaController_area",
      areaIDSchema,
      async (p) => client.getArea(p.areaID)
    ),
    defineTool(
      "list_branches",
      "All branches defined for a company from GET /v2/tier1/{shortName}/branch/branches.",
      "/v2/tier1/{shortName}/branch/branches",
      "BranchController_branches",
      pagedSchema,
      async (p) => client.getBranches({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_branch",
      "Get a specific branch given its unique Object ID (OID) from GET /v2/tier1/{shortName}/branch/branches/{branchID}.",
      "/v2/tier1/{shortName}/branch/branches/{branchID}",
      "BranchController_branch",
      branchIDSchema,
      async (p) => client.getBranch(p.branchID)
    ),
    defineTool(
      "get_company",
      "Information about a specific company from GET /v2/tier1/{shortName}/company.",
      "/v2/tier1/{shortName}/company",
      "CompanyController_GetCompany",
      emptySchema,
      async () => client.getCompany()
    ),
    defineTool(
      "list_counties",
      "A collection of all counties available for a company from GET /v2/tier1/{shortName}/county/counties.",
      "/v2/tier1/{shortName}/county/counties",
      "CountyController_counties",
      pagedSchema,
      async (p) => client.getCounties({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_county",
      "Get a specific county given its unique Object ID (OID) from GET /v2/tier1/{shortName}/county/counties/{countyID}.",
      "/v2/tier1/{shortName}/county/counties/{countyID}",
      "CountyController_county",
      countyIDSchema,
      async (p) => client.getCounty(p.countyID)
    ),
    defineTool(
      "list_county_branches",
      "A collection of branches that manage a specific county from GET /v2/tier1/{shortName}/county/counties/{countyID}/branches.",
      "/v2/tier1/{shortName}/county/counties/{countyID}/branches",
      "CountyController_GetCountiesBranches",
      countyBranchesSchema,
      async (p) => client.getCountyBranches(p.countyID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "list_diary_allocations",
      "A collection of all diary allocations from GET /v2/tier1/{shortName}/diary/allocations.",
      "/v2/tier1/{shortName}/diary/allocations",
      "DiaryController_allocations",
      pagedSchema,
      async (p) => client.getDiaryAllocations({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_diary_allocation",
      "Get a specific diary allocation given its unique Object ID (OID) from GET /v2/tier1/{shortName}/diary/allocations/{diaryAllocationID}.",
      "/v2/tier1/{shortName}/diary/allocations/{diaryAllocationID}",
      "DiaryController_allocation",
      allocationIDSchema,
      async (p) => client.getDiaryAllocation(p.diaryAllocationID)
    ),
    defineTool(
      "list_diary_appointments",
      "A collection of all diary appointments from GET /v2/tier1/{shortName}/diary/appointments.",
      "/v2/tier1/{shortName}/diary/appointments",
      "DiaryController_appointments",
      pagedSchema,
      async (p) => client.getDiaryAppointments({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_diary_appointment",
      "Get a specific diary appointment given its unique Object ID (OID) from GET /v2/tier1/{shortName}/diary/appointments/{diaryAppointmentID}.",
      "/v2/tier1/{shortName}/diary/appointments/{diaryAppointmentID}",
      "DiaryController_appointment",
      appointmentIDSchema,
      async (p) => client.getDiaryAppointment(p.diaryAppointmentID)
    ),
    defineTool(
      "list_diary_appointment_types",
      "A collection of all diary appointment types from GET /v2/tier1/{shortName}/diary/appointmenttypes.",
      "/v2/tier1/{shortName}/diary/appointmenttypes",
      "DiaryController_appointmentTypes",
      pagedSchema,
      async (p) => client.getDiaryAppointmentTypes({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_diary_appointment_type",
      "Get a specific diary appointment type given its unique Object ID (OID) from GET /v2/tier1/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}.",
      "/v2/tier1/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}",
      "DiaryController_appointmentType",
      appointmentTypeIDSchema,
      async (p) => client.getDiaryAppointmentType(p.diaryAppointmentTypeID)
    ),
    defineTool(
      "search_advertised_tenancies",
      "Search all properties available for rent given a range of search criteria from GET /v2/tier1/{shortName}/lettings/advertised.",
      "/v2/tier1/{shortName}/lettings/advertised",
      "LettingsController_GetAdvertised",
      advertisedTenanciesSchema,
      async (p) =>
        client.getAdvertisedTenancies({
          branchID: p.branchID,
          offset: p.offset,
          count: p.count,
          areaID: p.areaID,
          rentMinimum: p.rentMinimum,
          rentMaximum: p.rentMaximum,
          maximumTenants: p.maximumTenants,
          wantSharedProperties: p.wantSharedProperties,
          wantStudentProperties: p.wantStudentProperties,
        })
    ),
    defineTool(
      "search_advertised_tenancies_between_dates",
      "Search all properties available for rent given a range of search criteria and dates from GET /v2/tier1/{shortName}/lettings/advertisedbetweendates.",
      "/v2/tier1/{shortName}/lettings/advertisedbetweendates",
      "LettingsController_GetAdvertisedBetweenDates",
      advertisedTenanciesBetweenDatesSchema,
      async (p) =>
        client.getAdvertisedTenanciesBetweenDates({
          branchID: p.branchID,
          offset: p.offset,
          count: p.count,
          rangeStartDate: p.rangeStartDate,
          rangeEndDate: p.rangeEndDate,
          areaID: p.areaID,
          rentMinimum: p.rentMinimum,
          rentMaximum: p.rentMaximum,
          maximumTenants: p.maximumTenants,
          wantSharedProperties: p.wantSharedProperties,
          wantStudentProperties: p.wantStudentProperties,
        })
    ),
    defineTool(
      "list_tenancies",
      "A collection of all the company's tenancies from GET /v2/tier1/{shortName}/lettings/tenancies.",
      "/v2/tier1/{shortName}/lettings/tenancies",
      "LettingsController_tenancies",
      pagedSchema,
      async (p) => client.getTenancies({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_tenancy",
      "Get a specific tenancy given its unique Object ID (OID) from GET /v2/tier1/{shortName}/lettings/tenancies/{tenancyID}.",
      "/v2/tier1/{shortName}/lettings/tenancies/{tenancyID}",
      "LettingsController_tenancy",
      tenancyIDSchema,
      async (p) => client.getTenancy(p.tenancyID)
    ),
    defineTool(
      "download_tenancy_brochure",
      "Downloads the brochure relating to the latest advertised rental of a property from GET /v2/tier1/{shortName}/lettings/tenancies/{tenancyID}/brochure.",
      "/v2/tier1/{shortName}/lettings/tenancies/{tenancyID}/brochure",
      "LettingsController_GetTenancyBrochure",
      tenancyIDSchema,
      async (p) => client.getTenancyBrochure(p.tenancyID)
    ),
    defineTool(
      "list_photos",
      "A collection of all photos in the company from GET /v2/tier1/{shortName}/photo/photos.",
      "/v2/tier1/{shortName}/photo/photos",
      "PhotoController_photos",
      pagedSchema,
      async (p) => client.getPhotos({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_photo",
      "Get a specific photo given its unique Object ID (OID) from GET /v2/tier1/{shortName}/photo/photos/{photoID}.",
      "/v2/tier1/{shortName}/photo/photos/{photoID}",
      "PhotoController_photo",
      photoIDSchema,
      async (p) => client.getPhoto(p.photoID)
    ),
    defineTool(
      "download_photo",
      "Downloads the photo of a property given the property and photo ID from GET /v2/tier1/{shortName}/photos/photo/{photoID}/download.",
      "/v2/tier1/{shortName}/photos/photo/{photoID}/download",
      "PhotoController_GetPhotoDownload",
      photoDownloadSchema,
      async (p) => client.downloadPhoto(p.photoID, { width: p.width, height: p.height })
    ),
    defineTool(
      "list_properties",
      "A collection of all properties within a company from GET /v2/tier1/{shortName}/property/properties.",
      "/v2/tier1/{shortName}/property/properties",
      "PropertyController_properties",
      pagedSchema,
      async (p) => client.getProperties({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_property",
      "Get a specific property given its unique Object ID (OID) from GET /v2/tier1/{shortName}/property/properties/{propertyID}.",
      "/v2/tier1/{shortName}/property/properties/{propertyID}",
      "PropertyController_property",
      propertyIDSchema,
      async (p) => client.getProperty(p.propertyID)
    ),
    defineTool(
      "list_property_facilities",
      "A collection of facilities linked to a block, property or room from GET /v2/tier1/{shortName}/property/properties/{propertyID}/facilities.",
      "/v2/tier1/{shortName}/property/properties/{propertyID}/facilities",
      "PropertyController_GetPropertiesFacilities",
      propertyPagedSchema,
      async (p) => client.getPropertyFacilities(p.propertyID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "list_property_photos",
      "A collection showing all the photos linked to a specific block, property or room from GET /v2/tier1/{shortName}/property/properties/{propertyID}/photos.",
      "/v2/tier1/{shortName}/property/properties/{propertyID}/photos",
      "PropertyController_GetPropertiesPhotos",
      propertyPagedSchema,
      async (p) => client.getPropertyPhotos(p.propertyID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "list_property_rooms",
      "A collection of the rooms that belong to this property or block from GET /v2/tier1/{shortName}/property/properties/{propertyID}/rooms.",
      "/v2/tier1/{shortName}/property/properties/{propertyID}/rooms",
      "PropertyController_GetPropertiesRooms",
      propertyPagedSchema,
      async (p) => client.getPropertyRooms(p.propertyID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "list_property_tenancies",
      "A collection of all tenancies associated with this block, property or room from GET /v2/tier1/{shortName}/property/properties/{propertyID}/tenancies.",
      "/v2/tier1/{shortName}/property/properties/{propertyID}/tenancies",
      "PropertyController_GetPropertiesTenancies",
      propertyPagedSchema,
      async (p) => client.getPropertyTenancies(p.propertyID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "download_property_eer",
      "Downloads the energy efficiency report (EER) graph for a property from GET /v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eer.",
      "/v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eer",
      "PropertyController_GetPropertyEERDownload",
      propertyStructureIDSchema,
      async (p) => client.downloadPropertyEer(p.propertyStructureID)
    ),
    defineTool(
      "download_property_eir",
      "Downloads the environmental impact report (EIR) graph for a property from GET /v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eir.",
      "/v2/tier1/{shortName}/property/structures/{propertyStructureID}/reports/eir",
      "PropertyController_GetPropertyEIRDownload",
      propertyStructureIDSchema,
      async (p) => client.downloadPropertyEir(p.propertyStructureID)
    ),
    defineTool(
      "search_advertised_sales",
      "Search all sales properties available given a range of search criteria from GET /v2/tier1/{shortName}/sales/advertisedsales.",
      "/v2/tier1/{shortName}/sales/advertisedsales",
      "SalesController_GetAdvertisedSales",
      advertisedSalesSchema,
      async (p) =>
        client.getAdvertisedSales({
          branchID: p.branchID,
          offset: p.offset,
          count: p.count,
          onlyDevelopement: p.onlyDevelopement,
          onlyInvestements: p.onlyInvestements,
          minimumPrice: p.minimumPrice,
          maximumPrice: p.maximumPrice,
          minimumBeds: p.minimumBeds,
          minimumBathrooms: p.minimumBathrooms,
          minimumEnsuites: p.minimumEnsuites,
          minimumToilets: p.minimumToilets,
          minimumReception: p.minimumReception,
        })
    ),
    defineTool(
      "download_sales_eer",
      "Downloads the energy efficiency report (EER) graph for a sales instruction from GET /v2/tier1/{shortName}/sales/reports/eer/{salesInstructionID}.",
      "/v2/tier1/{shortName}/sales/reports/eer/{salesInstructionID}",
      "SalesController_GetEER",
      salesInstructionIDSchema,
      async (p) => client.downloadSalesEer(p.salesInstructionID)
    ),
    defineTool(
      "download_sales_eir",
      "Downloads the energy efficiency report (EIR) graph for a sales instruction from GET /v2/tier1/{shortName}/sales/reports/eir/{salesInstructionID}.",
      "/v2/tier1/{shortName}/sales/reports/eir/{salesInstructionID}",
      "SalesController_GetEIR",
      salesInstructionIDSchema,
      async (p) => client.downloadSalesEir(p.salesInstructionID)
    ),
    defineTool(
      "list_sales_feature_types",
      "A collection of all sales feature types linked to a company from GET /v2/tier1/{shortName}/sales/salesfeaturetypes.",
      "/v2/tier1/{shortName}/sales/salesfeaturetypes",
      "SalesController_salesFeatureTypes",
      pagedSchema,
      async (p) => client.getSalesFeatureTypes({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_sales_feature_type",
      "Get a specific sales feature type given its unique Object ID (OID) from GET /v2/tier1/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}.",
      "/v2/tier1/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}",
      "SalesController_salesFeatureType",
      salesFeatureTypeIDSchema,
      async (p) => client.getSalesFeatureType(p.salesFeatureTypeID)
    ),
    defineTool(
      "list_sales_instructions",
      "A collection of all sales instructions linked to a company from GET /v2/tier1/{shortName}/sales/salesinstructions.",
      "/v2/tier1/{shortName}/sales/salesinstructions",
      "SalesController_salesInstructions",
      pagedSchema,
      async (p) => client.getSalesInstructions({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_sales_instruction",
      "Get a specific sales instruction given its unique Object ID (OID) from GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}.",
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}",
      "SalesController_salesInstruction",
      salesInstructionIDSchema,
      async (p) => client.getSalesInstruction(p.salesInstructionID)
    ),
    defineTool(
      "list_sales_instruction_features",
      "A collection of all features linked to a sales instruction from GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/features.",
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/features",
      "SalesController_GetSalesInstructionsFeatures",
      salesInstructionPagedSchema,
      async (p) => client.getSalesInstructionFeatures(p.salesInstructionID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "list_sales_instruction_floor_plans",
      "A collection of floor plans linked to an instruction from GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans.",
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans",
      "SalesController_GetSalesInstructionsFloorPlans",
      salesInstructionPagedSchema,
      async (p) => client.getSalesInstructionFloorPlans(p.salesInstructionID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "list_sales_instruction_photos",
      "A collection of photos linked to an instruction from GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/photos.",
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/photos",
      "SalesController_GetSalesInstructionsPhotos",
      salesInstructionPagedSchema,
      async (p) => client.getSalesInstructionPhotos(p.salesInstructionID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "list_sales_instruction_rooms",
      "A collection of rooms linked to an instruction from GET /v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms.",
      "/v2/tier1/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms",
      "SalesController_GetSalesInstructionsRooms",
      salesInstructionPagedSchema,
      async (p) => client.getSalesInstructionRooms(p.salesInstructionID, { offset: p.offset, count: p.count })
    ),
    defineTool(
      "list_staff",
      "A collection of all the staff members linked to a specific company from GET /v2/tier1/{shortName}/staff/staff.",
      "/v2/tier1/{shortName}/staff/staff",
      "StaffController_staff",
      pagedSchema,
      async (p) => client.getStaff({ offset: p.offset, count: p.count })
    ),
    defineTool(
      "get_application_staff",
      "Get a specific application staff given its unique Object ID (OID) from GET /v2/tier1/{shortName}/staff/staff/{applicationStaffID}.",
      "/v2/tier1/{shortName}/staff/staff/{applicationStaffID}",
      "StaffController_applicationStaff",
      applicationStaffIDSchema,
      async (p) => client.getApplicationStaff(p.applicationStaffID)
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () =>
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${redactSecrets(name)}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OrchidClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OrchidClient());

export type { ClientOptions };
