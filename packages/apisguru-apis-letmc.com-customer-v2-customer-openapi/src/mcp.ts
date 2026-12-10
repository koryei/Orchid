import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the customer API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-letmc.com-customer-v2-customer-openapi";
const SERVER_VERSION = "v2-customer";

const shortName = z.string().min(1).describe("The unique client short-name");
const token = z.string().min(1).describe("The login token returned from the /session POST call");
const tenancyID = z.string().min(1).describe("The Tenancy ID");

const branchesSchema = z
  .object({
    shortName,
    offset: z.number().int().min(0).describe("The index of the first item to return"),
    count: z.number().int().min(1).max(1000).describe("The maximum number of items to return (up to 1000)"),
  })
  .strict();

const branchSchema = z
  .object({
    shortName,
    branchID: z.string().min(1).describe("The unique ID of the Branch"),
  })
  .strict();

const tokenOnlySchema = z.object({ shortName, token }).strict();

const documentSchema = z
  .object({
    shortName,
    token,
    ID: z.string().min(1).describe("The Document ID"),
  })
  .strict();

const inventorySchema = z.object({ shortName, token, tenancyID }).strict();

const invoiceSchema = z
  .object({
    shortName,
    token,
    invoiceID: z.string().min(1).describe("The invoice ID to load"),
  })
  .strict();

const sasSchema = z
  .object({
    shortName,
    token,
    yearEnd: z.number().int().describe("The Tax Year End"),
  })
  .strict();

const tenancySchema = z.object({ shortName, token, tenancyID }).strict();

const maintenancePreferenceSchema = z
  .object({
    shortName,
    token,
    tenancyID,
    name: z.string().min(1).describe("Name of the maintenance preference to add"),
    notes: z.string().describe("Notes of the maintenance preference to add"),
  })
  .strict();

const photoDownloadSchema = z
  .object({
    shortName,
    token,
    photoID: z.string().min(1).describe("The unique ID of the photo on the property"),
    width: z.number().int().min(1).optional().describe("An optional image width"),
    height: z.number().int().min(1).optional().describe("An optional image height"),
  })
  .strict();

const propertyPhotosSchema = z
  .object({
    shortName,
    token,
    propertyID: z.string().min(1).describe("The unique ID of the Property"),
    offset: z.number().int().min(0).describe("The index of the first item to return"),
    count: z.number().int().min(1).max(1000).describe("The maximum number of items to return (up to 1000)"),
  })
  .strict();

const loginSchema = z
  .object({
    shortName,
    username: z.string().min(1).describe("The user's username"),
    password: z.string().min(1).describe("The user's password"),
  })
  .strict();

const createLandlordLoginSchema = z
  .object({
    shortName,
    email: z.string().min(1).describe("The email address of the landlord"),
    title: z.string().min(1).describe("The title of the landlord"),
    forename: z.string().min(1).describe("The forename of the landlord"),
    surname: z.string().min(1).describe("The surname of the landlord"),
    propertyAddress: z.string().min(1).describe("Address of the property linked to the landlord"),
    contactDetails: z.string().min(1).describe("Contact details of the landlord"),
    branchID: z.string().min(1).optional().describe("Optional branch ID determining the in-tray of the request"),
  })
  .strict();

const changePasswordSchema = z
  .object({
    shortName,
    token,
    oldPassword: z.string().min(1).describe("The customer's existing password"),
    newPassword: z.string().min(1).describe("The customer's new password"),
  })
  .strict();

const resetPasswordSchema = z
  .object({
    shortName,
    email: z.string().min(1).describe("The login Email Address"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_branches",
      description: "List all branches defined for a company (GET /v2/customer/{shortName}/branch/branches).",
      method: "GET",
      path: "/v2/customer/{shortName}/branch/branches",
      operationId: "BranchController_GetBranches",
      inputSchema: branchesSchema,
      handler: (input) =>
        run(branchesSchema, input, (p) => client.getBranches(p.shortName, { offset: p.offset, count: p.count })),
    },
    {
      name: "get_branch",
      description: "Get a specific branch given its unique Object ID (OID).",
      method: "GET",
      path: "/v2/customer/{shortName}/branch/branches/{branchID}",
      operationId: "BranchController_GetBranch",
      inputSchema: branchSchema,
      handler: (input) => run(branchSchema, input, (p) => client.getBranch(p.shortName, p.branchID)),
    },
    {
      name: "get_landlord_accounting",
      description: "Get the accounting details for the landlord.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/accounting",
      operationId: "LandlordController_GetAccounts",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.getLandlordAccounting(p.shortName, p.token)),
    },
    {
      name: "get_landlord_document",
      description: "Download a document belonging to the landlord.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/document",
      operationId: "LandlordController_GetDocument",
      inputSchema: documentSchema,
      handler: (input) =>
        run(documentSchema, input, (p) => client.getLandlordDocument(p.shortName, { token: p.token, ID: p.ID })),
    },
    {
      name: "get_landlord_inventory",
      description: "Generate an inventory PDF for a tenancy.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/inventory",
      operationId: "LandlordController_GetInvetoryReport",
      inputSchema: inventorySchema,
      handler: (input) =>
        run(inventorySchema, input, (p) => client.getLandlordInventory(p.shortName, { token: p.token, tenancyID: p.tenancyID })),
    },
    {
      name: "get_landlord_invoice",
      description: "Get an invoice PDF belonging to the landlord.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/invoice",
      operationId: "LandlordController_GetInvoice",
      inputSchema: invoiceSchema,
      handler: (input) =>
        run(invoiceSchema, input, (p) => client.getLandlordInvoice(p.shortName, { token: p.token, invoiceID: p.invoiceID })),
    },
    {
      name: "get_landlord_crm_entries",
      description: "Retrieve the landlord's CRM entries.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/landlordcrmentries",
      operationId: "LandlordController_GetLandlordCrmEntries",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.getLandlordCrmEntries(p.shortName, p.token)),
    },
    {
      name: "get_landlord_maintenance",
      description: "Get active maintenance jobs for the landlord.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/maintenance",
      operationId: "LandlordController_GetMaintenanceJobs",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.getLandlordMaintenance(p.shortName, p.token)),
    },
    {
      name: "get_landlord_profit_loss",
      description: "Generate a profit and loss report.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/profitloss",
      operationId: "LandlordController_GetProfitLossReport",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.getLandlordProfitLoss(p.shortName, p.token)),
    },
    {
      name: "get_landlord_rent_arrears",
      description: "Get the rent arrears report.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/rentarrears",
      operationId: "LandlordController_GetRentArrears",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.getLandlordRentArrears(p.shortName, p.token)),
    },
    {
      name: "get_landlord_sas",
      description: "Generate a self assessment tax report for a tax year end.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/sas",
      operationId: "LandlordController_GetSASReport",
      inputSchema: sasSchema,
      handler: (input) =>
        run(sasSchema, input, (p) => client.getLandlordSas(p.shortName, { token: p.token, yearEnd: p.yearEnd })),
    },
    {
      name: "get_landlord_settings",
      description: "Get contact details of all linked landlords.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/settings",
      operationId: "LandlordController_GetSettings",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.getLandlordSettings(p.shortName, p.token)),
    },
    {
      name: "get_landlord_summary",
      description: "Get the summary details for the landlord landing page.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/summary",
      operationId: "LandlordController_GetSummaryDetails",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.getLandlordSummary(p.shortName, p.token)),
    },
    {
      name: "get_landlord_tenancy",
      description: "Get tenancy details.",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/tenancy",
      operationId: "LandlordController_GetTenancy",
      inputSchema: tenancySchema,
      handler: (input) =>
        run(tenancySchema, input, (p) => client.getLandlordTenancy(p.shortName, { token: p.token, tenancyID: p.tenancyID })),
    },
    {
      name: "create_maintenance_preference",
      description: "Post tenancy maintenance preferences.",
      method: "POST",
      path: "/v2/customer/{shortName}/landlord/tenancy/maintenance/preference",
      operationId: "LandlordController_CreateMaintenancePreference",
      inputSchema: maintenancePreferenceSchema,
      handler: (input) =>
        run(maintenancePreferenceSchema, input, (p) =>
          client.createMaintenancePreference(p.shortName, {
            token: p.token,
            tenancyID: p.tenancyID,
            name: p.name,
            notes: p.notes,
          })
        ),
    },
    {
      name: "get_tenancy_agreement_report",
      description: "Generate a tenancy agreement copy (PDF).",
      method: "GET",
      path: "/v2/customer/{shortName}/landlord/tenancyagreement",
      operationId: "LandlordController_GetTenancyAgreementReport",
      inputSchema: tenancySchema,
      handler: (input) =>
        run(tenancySchema, input, (p) =>
          client.getTenancyAgreementReport(p.shortName, { token: p.token, tenancyID: p.tenancyID })
        ),
    },
    {
      name: "get_photo_download",
      description: "Download the photo of a property given the photo ID.",
      method: "GET",
      path: "/v2/customer/{shortName}/photo/download",
      operationId: "PhotoController_GetPhotoDownload",
      inputSchema: photoDownloadSchema,
      handler: (input) =>
        run(photoDownloadSchema, input, (p) =>
          client.getPhotoDownload(p.shortName, {
            token: p.token,
            photoID: p.photoID,
            width: p.width,
            height: p.height,
          })
        ),
    },
    {
      name: "get_property_photos",
      description: "A paged collection of all photos linked to a specific property.",
      method: "GET",
      path: "/v2/customer/{shortName}/property/{propertyID}/photos",
      operationId: "PropertyController_GetPropertiesPhotos",
      inputSchema: propertyPhotosSchema,
      handler: (input) =>
        run(propertyPhotosSchema, input, (p) =>
          client.getPropertyPhotos(p.shortName, p.propertyID, { token: p.token, offset: p.offset, count: p.count })
        ),
    },
    {
      name: "logout",
      description: "Logout a customer previously logged in via the Login endpoint.",
      method: "DELETE",
      path: "/v2/customer/{shortName}/session",
      operationId: "SessionController_Logout",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.logout(p.shortName, p.token)),
    },
    {
      name: "get_session_info",
      description: "Gets information about the currently logged on customer.",
      method: "GET",
      path: "/v2/customer/{shortName}/session",
      operationId: "SessionController_GetSessionInfo",
      inputSchema: tokenOnlySchema,
      handler: (input) => run(tokenOnlySchema, input, (p) => client.getSessionInfo(p.shortName, p.token)),
    },
    {
      name: "login",
      description: "Login as a customer given their username and password.",
      method: "POST",
      path: "/v2/customer/{shortName}/session",
      operationId: "SessionController_Login",
      inputSchema: loginSchema,
      handler: (input) =>
        run(loginSchema, input, (p) => client.login(p.shortName, { username: p.username, password: p.password })),
    },
    {
      name: "create_landlord_login",
      description: "Send a request to the in-tray to create a landlord login.",
      method: "POST",
      path: "/v2/customer/{shortName}/session/createlandlordlogin",
      operationId: "SessionController_CreateLandlordLogin",
      inputSchema: createLandlordLoginSchema,
      handler: (input) =>
        run(createLandlordLoginSchema, input, (p) =>
          client.createLandlordLogin(p.shortName, {
            email: p.email,
            title: p.title,
            forename: p.forename,
            surname: p.surname,
            propertyAddress: p.propertyAddress,
            contactDetails: p.contactDetails,
            branchID: p.branchID,
          })
        ),
    },
    {
      name: "change_password",
      description: "Change the password of a customer given their existing and new password.",
      method: "PUT",
      path: "/v2/customer/{shortName}/session/password",
      operationId: "SessionController_ChangePassword",
      inputSchema: changePasswordSchema,
      handler: (input) =>
        run(changePasswordSchema, input, (p) =>
          client.changePassword(p.shortName, { token: p.token, oldPassword: p.oldPassword, newPassword: p.newPassword })
        ),
    },
    {
      name: "reset_password",
      description: "Reset the customer's password; an email is sent out to reset it.",
      method: "POST",
      path: "/v2/customer/{shortName}/session/resetpassword",
      operationId: "SessionController_ResetPassword",
      inputSchema: resetPasswordSchema,
      handler: (input) => run(resetPasswordSchema, input, (p) => client.resetPassword(p.shortName, p.email)),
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
    callTool: async (name, input) => {
      const tool = tools.find((entry) => entry.name === name);
      if (!tool) {
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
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
