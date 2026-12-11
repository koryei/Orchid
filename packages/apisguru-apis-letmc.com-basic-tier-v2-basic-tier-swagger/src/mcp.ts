import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { assertSafeKeys, bounded, scrubSecrets } from "./guard";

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

/** Semantic MCP server exposing every operation of the LetMC API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-letmc.com-basic-tier-v2-basic-tier-swagger";
const SERVER_VERSION = "0.0.1";

/**
 * A route-segment identifier: no slash, backslash or dot segment, so it can
 * never traverse out of its path position, and bounded in length.
 */
const id = z
  .string()
  .min(1)
  .max(512)
  .refine((value) => !/[\/\\]/.test(value) && value !== "." && value !== "..", {
    message: "Identifier must not contain path separators or dot segments",
  });

const shortName = id.describe("The unique client short-name");
const offset = z.number().int().min(0).describe("The index of the first item to return");
const count = z.number().int().min(1).max(1000).describe("The maximum number of items to return (up to 1000 per request)");

const pagingShape = { offset, count };
const entityShape = { shortName };

function textResult(data: unknown): McpToolResult {
  const text = scrubSecrets(typeof data === "string" ? data : JSON.stringify(data));
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = scrubSecrets(error instanceof Error ? error.message : "Unknown error");
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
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
    if (!bounded(input)) {
      throw new Error("Input exceeds size limits");
    }
    assertSafeKeys(input);
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed));
  } catch (error) {
    return errorResult(error);
  }
}

const areasSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const areaSchema = z.object({ ...entityShape, areaID: id.describe("The unique ID of the Area") }).strict();
const branchesSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const branchSchema = z
  .object({ ...entityShape, branchID: id.describe("The unique ID of the Branch") })
  .strict();
const companySchema = z.object({ ...entityShape }).strict();
const countiesSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const countySchema = z.object({ ...entityShape, countyID: id.describe("The unique ID of the County") }).strict();
const countyBranchesSchema = z
  .object({ ...entityShape, ...pagingShape, countyID: id.describe("The unique ID of the County") })
  .strict();
const diaryAllocationsSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const diaryAllocationSchema = z
  .object({
    ...entityShape,
    diaryAllocationID: id.describe("The unique ID of the DiaryAllocation"),
  })
  .strict();
const diaryAppointmentsSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const diaryAppointmentSchema = z
  .object({
    ...entityShape,
    diaryAppointmentID: id.describe("The unique ID of the DiaryAppointment"),
  })
  .strict();
const diaryAppointmentTypesSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const diaryAppointmentTypeSchema = z
  .object({
    ...entityShape,
    diaryAppointmentTypeID: id.describe("The unique ID of the DiaryAppointmentType"),
  })
  .strict();

const advertisedSchema = z
  .object({
    ...entityShape,
    ...pagingShape,
    branchID: id.describe("The unique ID of the Branch"),
    areaID: id.optional().describe("The unique ID of the Area"),
    rentMinimum: z.number().optional().describe("The minimum advertised rent to search for"),
    rentMaximum: z.number().optional().describe("The maximum advertised rent to search for"),
    maximumTenants: z.number().int().optional().describe("The maximum number of tenants a property can accommodate"),
    wantSharedProperties: z.boolean().optional().describe("Search for shared properties?"),
    wantStudentProperties: z.boolean().optional().describe("Search for student properties?"),
  })
  .strict();

const advertisedBetweenDatesSchema = z
  .object({
    ...entityShape,
    ...pagingShape,
    branchID: id.describe("The unique ID of the Branch"),
    rangeStartDate: z.string().min(1).describe("The date to search from"),
    rangeEndDate: z.string().min(1).describe("The date to search to"),
    areaID: id.optional().describe("The unique ID of the Area"),
    rentMinimum: z.number().optional().describe("The minimum advertised rent to search for"),
    rentMaximum: z.number().optional().describe("The maximum advertised rent to search for"),
    maximumTenants: z.number().int().optional().describe("The maximum number of tenants a property can accommodate"),
    wantSharedProperties: z.boolean().optional().describe("Search for shared properties?"),
    wantStudentProperties: z.boolean().optional().describe("Search for student properties?"),
  })
  .strict();

const tenanciesSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const tenancySchema = z
  .object({ ...entityShape, tenancyID: id.describe("The unique ID of the Tenancy") })
  .strict();
const tenancyBrochureSchema = z
  .object({ ...entityShape, tenancyID: id.describe("The unique ID of the tenancy") })
  .strict();
const photosSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const photoSchema = z.object({ ...entityShape, photoID: id.describe("The unique ID of the Photo") }).strict();
const photoDownloadSchema = z
  .object({
    ...entityShape,
    photoID: id.describe("The unique ID of the photo on the property"),
    width: z.number().int().optional().describe("An optional parameter specifying the image width"),
    height: z.number().int().optional().describe("An optional parameter specifying the image height"),
  })
  .strict();
const propertiesSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const propertySchema = z
  .object({ ...entityShape, propertyID: id.describe("The unique ID of the Property") })
  .strict();
const propertyChildSchema = z
  .object({ ...entityShape, ...pagingShape, propertyID: id.describe("The unique ID of the Property") })
  .strict();
const propertyStructureReportSchema = z
  .object({
    ...entityShape,
    propertyStructureID: id.describe("The unique ID of the property structure"),
  })
  .strict();

const advertisedSalesSchema = z
  .object({
    ...entityShape,
    ...pagingShape,
    branchID: id.describe("The unique ID of the Branch"),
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

const salesReportSchema = z
  .object({
    ...entityShape,
    salesInstructionID: id.describe("The unique ID of the SalesInstruction"),
  })
  .strict();
const salesFeatureTypesSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const salesFeatureTypeSchema = z
  .object({
    ...entityShape,
    salesFeatureTypeID: id.describe("The unique ID of the SalesFeatureType"),
  })
  .strict();
const salesInstructionsSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const salesInstructionSchema = z
  .object({
    ...entityShape,
    salesInstructionID: id.describe("The unique ID of the SalesInstruction"),
  })
  .strict();
const salesInstructionChildSchema = z
  .object({
    ...entityShape,
    ...pagingShape,
    salesInstructionID: id.describe("The unique ID of the SalesInstruction"),
  })
  .strict();
const staffSchema = z.object({ ...entityShape, ...pagingShape }).strict();
const staffMemberSchema = z
  .object({
    ...entityShape,
    applicationStaffID: id.describe("The unique ID of the ApplicationStaff"),
  })
  .strict();
const viewingBookingsSchema = z
  .object({
    ...entityShape,
    preferredDate: z.string().min(1).describe("The preferred date for a viewing"),
    propertyIDsToView: z.array(id).min(1).max(64).describe("An array of unique IDs of properties to view"),
  })
  .strict();
const makeBookingSchema = z
  .object({
    ...entityShape,
    forename: z.string().min(1).describe("The forename of the prospect"),
    surname: z.string().min(1).describe("The surname of the prospect"),
    mobilePhone: z.string().min(1).describe("The mobile phone number of the prospect"),
    emailAddress: z.string().min(1).describe("The email address of the prospect"),
    propertyIDsToView: z.array(id).min(1).max(64).describe("An array of unique IDs of properties to view"),
    wantRoomInSharedProperty: z.boolean().optional().describe("Whether the prospect wants a shared property"),
    alertMinRent: z.number().optional().describe("The minimum rent amount the prospect is looking for"),
    alertMaxRent: z.number().optional().describe("The maximum rent amount the prospect is looking for"),
    alertNumberOfBeds: z.number().int().optional().describe("The minimum number of beds the prospect is looking for"),
    alertAreaID: id.optional().describe("The unique ID of the area the prospect is looking for"),
    alertTenantType: z
      .enum(["Employed", "SelfEmployed", "Unemployed", "Student", "OwnMeans", "Retired", "Company", "Council"])
      .optional()
      .describe("The tenancy type the prospect is looking for"),
    subscribeToEmailAlerts: z.boolean().optional().describe("Whether to subscribe the prospect to email alerts"),
    subscribeToSMSAlerts: z.boolean().optional().describe("Whether to subscribe the prospect to SMS alerts"),
    booking: z
      .object({
        Start: z.string().min(1).describe("The start time of the booking"),
        End: z.string().min(1).describe("The end time of the booking"),
        StaffName: z.string().min(1).describe("The name of the staff member this booking is with"),
        StaffID: id.describe("The unique ID of the staff member this booking is with"),
      })
      .strict()
      .describe("The prospect's selected viewing slot"),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "list_areas",
      description: "A collection of all the areas for a company from GET /v2/tier2/{shortName}/area/areas.",
      method: "GET",
      path: "/v2/tier2/{shortName}/area/areas",
      operationId: "listAreas",
      inputSchema: areasSchema,
      handler: (input) =>
        run(areasSchema, input, (p) => client.listAreas({ shortName: p.shortName, offset: p.offset, count: p.count })),
    },
    {
      name: "get_area",
      description: "Get a specific area given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/area/areas/{areaID}",
      operationId: "getArea",
      inputSchema: areaSchema,
      handler: (input) => run(areaSchema, input, (p) => client.getArea({ shortName: p.shortName, areaID: p.areaID })),
    },
    {
      name: "list_branches",
      description: "All branches defined for a company.",
      method: "GET",
      path: "/v2/tier2/{shortName}/branch/branches",
      operationId: "listBranches",
      inputSchema: branchesSchema,
      handler: (input) =>
        run(branchesSchema, input, (p) =>
          client.listBranches({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_branch",
      description: "Get a specific branch given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/branch/branches/{branchID}",
      operationId: "getBranch",
      inputSchema: branchSchema,
      handler: (input) =>
        run(branchSchema, input, (p) => client.getBranch({ shortName: p.shortName, branchID: p.branchID })),
    },
    {
      name: "get_company",
      description: "Information about a specific company.",
      method: "GET",
      path: "/v2/tier2/{shortName}/company",
      operationId: "CompanyController_GetCompany",
      inputSchema: companySchema,
      handler: (input) => run(companySchema, input, (p) => client.getCompany({ shortName: p.shortName })),
    },
    {
      name: "list_counties",
      description: "A collection of all counties available for a company.",
      method: "GET",
      path: "/v2/tier2/{shortName}/county/counties",
      operationId: "listCounties",
      inputSchema: countiesSchema,
      handler: (input) =>
        run(countiesSchema, input, (p) =>
          client.listCounties({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_county",
      description: "Get a specific county given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/county/counties/{countyID}",
      operationId: "getCounty",
      inputSchema: countySchema,
      handler: (input) =>
        run(countySchema, input, (p) => client.getCounty({ shortName: p.shortName, countyID: p.countyID })),
    },
    {
      name: "get_county_branches",
      description: "A collection of branches that manage a specific county.",
      method: "GET",
      path: "/v2/tier2/{shortName}/county/counties/{countyID}/branches",
      operationId: "CountyController_GetCountiesBranches",
      inputSchema: countyBranchesSchema,
      handler: (input) =>
        run(countyBranchesSchema, input, (p) =>
          client.getCountyBranches({
            shortName: p.shortName,
            countyID: p.countyID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "list_diary_allocations",
      description: "A collection of all diary allocations.",
      method: "GET",
      path: "/v2/tier2/{shortName}/diary/allocations",
      operationId: "listDiaryAllocations",
      inputSchema: diaryAllocationsSchema,
      handler: (input) =>
        run(diaryAllocationsSchema, input, (p) =>
          client.listDiaryAllocations({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_diary_allocation",
      description: "Get a specific diary allocation given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/diary/allocations/{diaryAllocationID}",
      operationId: "getDiaryAllocation",
      inputSchema: diaryAllocationSchema,
      handler: (input) =>
        run(diaryAllocationSchema, input, (p) =>
          client.getDiaryAllocation({ shortName: p.shortName, diaryAllocationID: p.diaryAllocationID })
        ),
    },
    {
      name: "list_diary_appointments",
      description: "A collection of all diary appointments.",
      method: "GET",
      path: "/v2/tier2/{shortName}/diary/appointments",
      operationId: "listDiaryAppointments",
      inputSchema: diaryAppointmentsSchema,
      handler: (input) =>
        run(diaryAppointmentsSchema, input, (p) =>
          client.listDiaryAppointments({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_diary_appointment",
      description: "Get a specific diary appointment given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/diary/appointments/{diaryAppointmentID}",
      operationId: "getDiaryAppointment",
      inputSchema: diaryAppointmentSchema,
      handler: (input) =>
        run(diaryAppointmentSchema, input, (p) =>
          client.getDiaryAppointment({ shortName: p.shortName, diaryAppointmentID: p.diaryAppointmentID })
        ),
    },
    {
      name: "list_diary_appointment_types",
      description: "A collection of all diary appointment types.",
      method: "GET",
      path: "/v2/tier2/{shortName}/diary/appointmenttypes",
      operationId: "listDiaryAppointmentTypes",
      inputSchema: diaryAppointmentTypesSchema,
      handler: (input) =>
        run(diaryAppointmentTypesSchema, input, (p) =>
          client.listDiaryAppointmentTypes({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_diary_appointment_type",
      description: "Get a specific diary appointment type given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/diary/appointmenttypes/{diaryAppointmentTypeID}",
      operationId: "getDiaryAppointmentType",
      inputSchema: diaryAppointmentTypeSchema,
      handler: (input) =>
        run(diaryAppointmentTypeSchema, input, (p) =>
          client.getDiaryAppointmentType({
            shortName: p.shortName,
            diaryAppointmentTypeID: p.diaryAppointmentTypeID,
          })
        ),
    },
    {
      name: "get_advertised_tenancies",
      description: "Search all properties available for rent given a range of search criteria.",
      method: "GET",
      path: "/v2/tier2/{shortName}/lettings/advertised",
      operationId: "LettingsController_GetAdvertised",
      inputSchema: advertisedSchema,
      handler: (input) => run(advertisedSchema, input, (p) => client.getAdvertisedTenancies(p)),
    },
    {
      name: "get_advertised_tenancies_between_dates",
      description: "Search all properties available for rent given a range of search criteria and dates.",
      method: "GET",
      path: "/v2/tier2/{shortName}/lettings/advertisedbetweendates",
      operationId: "LettingsController_GetAdvertisedBetweenDates",
      inputSchema: advertisedBetweenDatesSchema,
      handler: (input) => run(advertisedBetweenDatesSchema, input, (p) => client.getAdvertisedTenanciesBetweenDates(p)),
    },
    {
      name: "list_tenancies",
      description: "A collection of all the company's tenancies.",
      method: "GET",
      path: "/v2/tier2/{shortName}/lettings/tenancies",
      operationId: "listTenancies",
      inputSchema: tenanciesSchema,
      handler: (input) =>
        run(tenanciesSchema, input, (p) =>
          client.listTenancies({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_tenancy",
      description: "Get a specific tenancy given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/lettings/tenancies/{tenancyID}",
      operationId: "getTenancy",
      inputSchema: tenancySchema,
      handler: (input) =>
        run(tenancySchema, input, (p) => client.getTenancy({ shortName: p.shortName, tenancyID: p.tenancyID })),
    },
    {
      name: "get_tenancy_brochure",
      description: "Downloads the brochure relating to the latest advertised rental of a property.",
      method: "GET",
      path: "/v2/tier2/{shortName}/lettings/tenancies/{tenancyID}/brochure",
      operationId: "LettingsController_GetTenancyBrochure",
      inputSchema: tenancyBrochureSchema,
      handler: (input) =>
        run(tenancyBrochureSchema, input, async (p) => {
          const download = await client.getTenancyBrochure({ shortName: p.shortName, tenancyID: p.tenancyID });
          return {
            contentType: download.contentType,
            byteLength: download.bytes.byteLength,
          };
        }),
    },
    {
      name: "list_photos",
      description: "A collection of all photos in the company.",
      method: "GET",
      path: "/v2/tier2/{shortName}/photo/photos",
      operationId: "listPhotos",
      inputSchema: photosSchema,
      handler: (input) =>
        run(photosSchema, input, (p) => client.listPhotos({ shortName: p.shortName, offset: p.offset, count: p.count })),
    },
    {
      name: "get_photo",
      description: "Get a specific photo given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/photo/photos/{photoID}",
      operationId: "getPhoto",
      inputSchema: photoSchema,
      handler: (input) =>
        run(photoSchema, input, (p) => client.getPhoto({ shortName: p.shortName, photoID: p.photoID })),
    },
    {
      name: "get_photo_download",
      description: "Downloads the photo of a property given the property and photo ID.",
      method: "GET",
      path: "/v2/tier2/{shortName}/photos/photo/{photoID}/download",
      operationId: "PhotoController_GetPhotoDownload",
      inputSchema: photoDownloadSchema,
      handler: (input) =>
        run(photoDownloadSchema, input, async (p) => {
          const download = await client.getPhotoDownload({
            shortName: p.shortName,
            photoID: p.photoID,
            width: p.width,
            height: p.height,
          });
          return { contentType: download.contentType, byteLength: download.bytes.byteLength };
        }),
    },
    {
      name: "list_properties",
      description: "A collection of all properties within a company.",
      method: "GET",
      path: "/v2/tier2/{shortName}/property/properties",
      operationId: "listProperties",
      inputSchema: propertiesSchema,
      handler: (input) =>
        run(propertiesSchema, input, (p) =>
          client.listProperties({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_property",
      description: "Get a specific property given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/property/properties/{propertyID}",
      operationId: "getProperty",
      inputSchema: propertySchema,
      handler: (input) =>
        run(propertySchema, input, (p) => client.getProperty({ shortName: p.shortName, propertyID: p.propertyID })),
    },
    {
      name: "get_property_facilities",
      description: "A collection of facilities linked to a block, property or room.",
      method: "GET",
      path: "/v2/tier2/{shortName}/property/properties/{propertyID}/facilities",
      operationId: "PropertyController_GetPropertiesFacilities",
      inputSchema: propertyChildSchema,
      handler: (input) =>
        run(propertyChildSchema, input, (p) =>
          client.getPropertyFacilities({
            shortName: p.shortName,
            propertyID: p.propertyID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "get_property_photos",
      description: "A collection showing all the photos linked to a specific block, property or room.",
      method: "GET",
      path: "/v2/tier2/{shortName}/property/properties/{propertyID}/photos",
      operationId: "PropertyController_GetPropertiesPhotos",
      inputSchema: propertyChildSchema,
      handler: (input) =>
        run(propertyChildSchema, input, (p) =>
          client.getPropertyPhotos({
            shortName: p.shortName,
            propertyID: p.propertyID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "get_property_rooms",
      description: "A collection of the rooms that belong to this property or block.",
      method: "GET",
      path: "/v2/tier2/{shortName}/property/properties/{propertyID}/rooms",
      operationId: "PropertyController_GetPropertiesRooms",
      inputSchema: propertyChildSchema,
      handler: (input) =>
        run(propertyChildSchema, input, (p) =>
          client.getPropertyRooms({
            shortName: p.shortName,
            propertyID: p.propertyID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "get_property_tenancies",
      description: "A collection of all tenancies associated with this block, property or room.",
      method: "GET",
      path: "/v2/tier2/{shortName}/property/properties/{propertyID}/tenancies",
      operationId: "PropertyController_GetPropertiesTenancies",
      inputSchema: propertyChildSchema,
      handler: (input) =>
        run(propertyChildSchema, input, (p) =>
          client.getPropertyTenancies({
            shortName: p.shortName,
            propertyID: p.propertyID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "get_property_eer_report",
      description: "Downloads the energy efficiency report (EER) graph for a property.",
      method: "GET",
      path: "/v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eer",
      operationId: "PropertyController_GetPropertyEERDownload",
      inputSchema: propertyStructureReportSchema,
      handler: (input) =>
        run(propertyStructureReportSchema, input, async (p) => {
          const download = await client.getPropertyEerReport({
            shortName: p.shortName,
            propertyStructureID: p.propertyStructureID,
          });
          return { contentType: download.contentType, byteLength: download.bytes.byteLength };
        }),
    },
    {
      name: "get_property_eir_report",
      description: "Downloads the environmental impact report (EIR) graph for a property.",
      method: "GET",
      path: "/v2/tier2/{shortName}/property/structures/{propertyStructureID}/reports/eir",
      operationId: "PropertyController_GetPropertyEIRDownload",
      inputSchema: propertyStructureReportSchema,
      handler: (input) =>
        run(propertyStructureReportSchema, input, async (p) => {
          const download = await client.getPropertyEirReport({
            shortName: p.shortName,
            propertyStructureID: p.propertyStructureID,
          });
          return { contentType: download.contentType, byteLength: download.bytes.byteLength };
        }),
    },
    {
      name: "get_advertised_sales",
      description: "Search all sales properties available given a range of search criteria.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/advertisedsales",
      operationId: "SalesController_GetAdvertisedSales",
      inputSchema: advertisedSalesSchema,
      handler: (input) => run(advertisedSalesSchema, input, (p) => client.getAdvertisedSales(p)),
    },
    {
      name: "get_sales_eer_report",
      description: "Downloads the energy efficiency report (EER) graph for a sales instruction.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/reports/eer/{salesInstructionID}",
      operationId: "SalesController_GetEER",
      inputSchema: salesReportSchema,
      handler: (input) =>
        run(salesReportSchema, input, async (p) => {
          const download = await client.getSalesEerReport({
            shortName: p.shortName,
            salesInstructionID: p.salesInstructionID,
          });
          return { contentType: download.contentType, byteLength: download.bytes.byteLength };
        }),
    },
    {
      name: "get_sales_eir_report",
      description: "Downloads the energy efficiency report (EIR) graph for a sales instruction.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/reports/eir/{salesInstructionID}",
      operationId: "SalesController_GetEIR",
      inputSchema: salesReportSchema,
      handler: (input) =>
        run(salesReportSchema, input, async (p) => {
          const download = await client.getSalesEirReport({
            shortName: p.shortName,
            salesInstructionID: p.salesInstructionID,
          });
          return { contentType: download.contentType, byteLength: download.bytes.byteLength };
        }),
    },
    {
      name: "list_sales_feature_types",
      description: "A collection of all sales feature types linked to a company.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/salesfeaturetypes",
      operationId: "listSalesFeatureTypes",
      inputSchema: salesFeatureTypesSchema,
      handler: (input) =>
        run(salesFeatureTypesSchema, input, (p) =>
          client.listSalesFeatureTypes({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_sales_feature_type",
      description: "Get a specific sales feature type given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/salesfeaturetypes/{salesFeatureTypeID}",
      operationId: "getSalesFeatureType",
      inputSchema: salesFeatureTypeSchema,
      handler: (input) =>
        run(salesFeatureTypeSchema, input, (p) =>
          client.getSalesFeatureType({ shortName: p.shortName, salesFeatureTypeID: p.salesFeatureTypeID })
        ),
    },
    {
      name: "list_sales_instructions",
      description: "A collection of all sales instructions linked to a company.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/salesinstructions",
      operationId: "listSalesInstructions",
      inputSchema: salesInstructionsSchema,
      handler: (input) =>
        run(salesInstructionsSchema, input, (p) =>
          client.listSalesInstructions({ shortName: p.shortName, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "get_sales_instruction",
      description: "Get a specific sales instruction given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}",
      operationId: "getSalesInstruction",
      inputSchema: salesInstructionSchema,
      handler: (input) =>
        run(salesInstructionSchema, input, (p) =>
          client.getSalesInstruction({ shortName: p.shortName, salesInstructionID: p.salesInstructionID })
        ),
    },
    {
      name: "get_sales_instruction_features",
      description: "A collection of all features linked to a sales instruction.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/features",
      operationId: "SalesController_GetSalesInstructionsFeatures",
      inputSchema: salesInstructionChildSchema,
      handler: (input) =>
        run(salesInstructionChildSchema, input, (p) =>
          client.getSalesInstructionFeatures({
            shortName: p.shortName,
            salesInstructionID: p.salesInstructionID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "get_sales_instruction_floor_plans",
      description: "A collection of floor plans linked to an instruction.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/floorplans",
      operationId: "SalesController_GetSalesInstructionsFloorPlans",
      inputSchema: salesInstructionChildSchema,
      handler: (input) =>
        run(salesInstructionChildSchema, input, (p) =>
          client.getSalesInstructionFloorPlans({
            shortName: p.shortName,
            salesInstructionID: p.salesInstructionID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "get_sales_instruction_photos",
      description: "A collection of photos linked to an instruction.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/photos",
      operationId: "SalesController_GetSalesInstructionsPhotos",
      inputSchema: salesInstructionChildSchema,
      handler: (input) =>
        run(salesInstructionChildSchema, input, (p) =>
          client.getSalesInstructionPhotos({
            shortName: p.shortName,
            salesInstructionID: p.salesInstructionID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "get_sales_instruction_rooms",
      description: "A collection of rooms linked to an instruction.",
      method: "GET",
      path: "/v2/tier2/{shortName}/sales/salesinstructions/{salesInstructionID}/rooms",
      operationId: "SalesController_GetSalesInstructionsRooms",
      inputSchema: salesInstructionChildSchema,
      handler: (input) =>
        run(salesInstructionChildSchema, input, (p) =>
          client.getSalesInstructionRooms({
            shortName: p.shortName,
            salesInstructionID: p.salesInstructionID,
            offset: p.offset,
            count: p.count,
          })
        ),
    },
    {
      name: "list_staff",
      description: "A collection of all the staff members linked to a specific company.",
      method: "GET",
      path: "/v2/tier2/{shortName}/staff/staff",
      operationId: "listStaff",
      inputSchema: staffSchema,
      handler: (input) =>
        run(staffSchema, input, (p) => client.listStaff({ shortName: p.shortName, offset: p.offset, count: p.count })),
    },
    {
      name: "get_staff_member",
      description: "Get a specific application staff given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/tier2/{shortName}/staff/staff/{applicationStaffID}",
      operationId: "getStaffMember",
      inputSchema: staffMemberSchema,
      handler: (input) =>
        run(staffMemberSchema, input, (p) =>
          client.getStaffMember({ shortName: p.shortName, applicationStaffID: p.applicationStaffID })
        ),
    },
    {
      name: "get_viewing_bookings",
      description: "Gets a list of available viewing slots for one or more properties.",
      method: "GET",
      path: "/v2/tier2/{shortName}/viewing/bookings",
      operationId: "ViewingController_GetBookings",
      inputSchema: viewingBookingsSchema,
      handler: (input) =>
        run(viewingBookingsSchema, input, (p) =>
          client.getViewingBookings({
            shortName: p.shortName,
            preferredDate: p.preferredDate,
            propertyIDsToView: p.propertyIDsToView,
          })
        ),
    },
    {
      name: "make_viewing_booking",
      description: "Book an appointment for a viewing slot returned from GET /v2/tier2/{shortName}/viewing/bookings.",
      method: "POST",
      path: "/v2/tier2/{shortName}/viewing/bookings",
      operationId: "ViewingController_MakeBooking",
      inputSchema: makeBookingSchema,
      handler: (input) =>
        run(makeBookingSchema, input, (p) =>
          client.makeViewingBooking(
            {
              shortName: p.shortName,
              forename: p.forename,
              surname: p.surname,
              mobilePhone: p.mobilePhone,
              emailAddress: p.emailAddress,
              propertyIDsToView: p.propertyIDsToView,
              wantRoomInSharedProperty: p.wantRoomInSharedProperty,
              alertMinRent: p.alertMinRent,
              alertMaxRent: p.alertMaxRent,
              alertNumberOfBeds: p.alertNumberOfBeds,
              alertAreaID: p.alertAreaID,
              alertTenantType: p.alertTenantType,
              subscribeToEmailAlerts: p.subscribeToEmailAlerts,
              subscribeToSMSAlerts: p.subscribeToSMSAlerts,
            },
            p.booking
          )
        ),
    },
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
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
