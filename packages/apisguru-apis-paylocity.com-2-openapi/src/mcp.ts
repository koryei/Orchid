import { z } from "zod";
import { ApiError, PaylocityClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Paylocity API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-paylocity.com-2-openapi";
const SERVER_VERSION = "2";

const companyId = z
  .string()
  .min(1)
  .max(20)
  .describe("Company Id assigned by Paylocity, for example 12345");
const employeeId = z.string().min(1).max(20).describe("Employee Id, for example 1001");
const codeResource = z
  .string()
  .min(1)
  .max(50)
  .describe("Type of company code, for example costcenter1, deductions, earnings, taxes, paygrade, positions");
const category = z.string().min(1).max(50).describe("Custom field category, for example PayrollAndHR");
const earningCode = z.string().min(1).max(10).describe("Earning code configured in Web Pay");
const taxCode = z.string().min(1).max(50).describe("Local tax code configured in Web Pay");
const startDate = z.string().min(1).max(20).describe("Earning start date, for example 2024-01-01");
const year = z.string().regex(/^\d{4}$/, "year must be a four digit number").describe("Pay statement year");
const checkDate = z.string().min(1).max(20).describe("Pay statement check date");
const pagesize = z.number().int().positive().optional().describe("Number of records per page (default 25)");
const pagenumber = z.number().int().nonnegative().optional().describe("0-based page number (default 0)");
const includetotalcount = z
  .boolean()
  .optional()
  .describe("Include the total record count in the X-Pcty-Total-Count header (default true)");
const codegroup = z
  .string()
  .min(1)
  .max(50)
  .optional()
  .describe("Pay statement detail code group, for example 401k, Memo, Reg, OT, FED, SITW");

const payload = z
  .record(z.unknown())
  .describe("JSON request body as documented by the Paylocity Web Services API");

const pageQuery = { pagesize, pagenumber, includetotalcount };
const payStatementQuery = { ...pageQuery, codegroup };

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "{}" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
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

interface ToolDefinition<Schema extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly schema: Schema;
  readonly execute: (client: PaylocityClient, input: z.infer<Schema>) => Promise<unknown>;
}

function defineTool<Schema extends z.ZodTypeAny>(
  client: PaylocityClient,
  def: ToolDefinition<Schema>
): McpTool<Schema> {
  return {
    name: def.name,
    description: def.description,
    method: def.method,
    path: def.path,
    operationId: def.operationId,
    inputSchema: def.schema,
    handler: (input: unknown) => run(def.schema, input, (parsed) => def.execute(client, parsed)),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: PaylocityClient): readonly McpTool[] {
  return [
    defineTool(client, {
      name: "get_company_codes",
      description:
        "Get all company codes and descriptions for a company and code resource such as cost centers, deductions, earnings, taxes, paygrades or positions (GET /v2/companies/{companyId}/codes/{codeResource}).",
      method: "GET",
      path: "/v2/companies/{companyId}/codes/{codeResource}",
      operationId: "getCompanyCodes",
      schema: z.object({ companyId, codeResource }).strict(),
      execute: (c, i) => c.getCompanyCodes(i.companyId, i.codeResource),
    }),
    defineTool(client, {
      name: "get_custom_fields",
      description:
        "Get all custom field definitions of a company for one category (GET /v2/companies/{companyId}/customfields/{category}).",
      method: "GET",
      path: "/v2/companies/{companyId}/customfields/{category}",
      operationId: "getCustomFields",
      schema: z.object({ companyId, category }).strict(),
      execute: (c, i) => c.getCustomFields(i.companyId, i.category),
    }),
    defineTool(client, {
      name: "add_employee",
      description:
        "Add a new employee to Web Pay, honouring the company New Hire Template required fields (POST /v2/companies/{companyId}/employees).",
      method: "POST",
      path: "/v2/companies/{companyId}/employees",
      operationId: "addEmployee",
      schema: z.object({ companyId, body: payload }).strict(),
      execute: (c, i) => c.addEmployee(i.companyId, i.body),
    }),
    defineTool(client, {
      name: "get_all_employees",
      description:
        "List the employees currently available in Web Pay with optional paging (GET /v2/companies/{companyId}/employees/).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/",
      operationId: "getAllEmployees",
      schema: z.object({ companyId, ...pageQuery }).strict(),
      execute: (c, i) =>
        c.getAllEmployees(i.companyId, {
          pagesize: i.pagesize,
          pagenumber: i.pagenumber,
          includetotalcount: i.includetotalcount,
        }),
    }),
    defineTool(client, {
      name: "get_employee",
      description: "Get a single employee by id (GET /v2/companies/{companyId}/employees/{employeeId}).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}",
      operationId: "getEmployee",
      schema: z.object({ companyId, employeeId }).strict(),
      execute: (c, i) => c.getEmployee(i.companyId, i.employeeId),
    }),
    defineTool(client, {
      name: "update_employee",
      description:
        "Update an existing employee in Web Pay (PATCH /v2/companies/{companyId}/employees/{employeeId}).",
      method: "PATCH",
      path: "/v2/companies/{companyId}/employees/{employeeId}",
      operationId: "updateEmployee",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.updateEmployee(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "update_additional_rates",
      description:
        "Add or update the additional pay rates of an employee (PUT /v2/companies/{companyId}/employees/{employeeId}/additionalRates).",
      method: "PUT",
      path: "/v2/companies/{companyId}/employees/{employeeId}/additionalRates",
      operationId: "updateAdditionalRates",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.updateAdditionalRates(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "update_benefit_setup",
      description:
        "Add or update the benefit setup of an employee (PUT /v2/companies/{companyId}/employees/{employeeId}/benefitSetup).",
      method: "PUT",
      path: "/v2/companies/{companyId}/employees/{employeeId}/benefitSetup",
      operationId: "updateBenefitSetup",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.updateBenefitSetup(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "get_direct_deposit",
      description:
        "Get the main and additional direct deposit accounts of an employee (GET /v2/companies/{companyId}/employees/{employeeId}/directDeposit).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/directDeposit",
      operationId: "getDirectDeposit",
      schema: z.object({ companyId, employeeId }).strict(),
      execute: (c, i) => c.getDirectDeposit(i.companyId, i.employeeId),
    }),
    defineTool(client, {
      name: "get_earnings",
      description:
        "Get all earnings of an employee (GET /v2/companies/{companyId}/employees/{employeeId}/earnings).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/earnings",
      operationId: "getEarnings",
      schema: z.object({ companyId, employeeId }).strict(),
      execute: (c, i) => c.getEarnings(i.companyId, i.employeeId),
    }),
    defineTool(client, {
      name: "update_earning",
      description:
        "Add or update an earning of an employee (PUT /v2/companies/{companyId}/employees/{employeeId}/earnings).",
      method: "PUT",
      path: "/v2/companies/{companyId}/employees/{employeeId}/earnings",
      operationId: "updateEarning",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.updateEarning(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "get_earning_by_code",
      description:
        "Get the earnings of an employee filtered by earning code (GET /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}",
      operationId: "getEarningByCode",
      schema: z.object({ companyId, employeeId, earningCode }).strict(),
      execute: (c, i) => c.getEarningByCode(i.companyId, i.employeeId, i.earningCode),
    }),
    defineTool(client, {
      name: "delete_earning",
      description:
        "Delete one earning by earning code and start date (DELETE /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}).",
      method: "DELETE",
      path: "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}",
      operationId: "deleteEarning",
      schema: z.object({ companyId, employeeId, earningCode, startDate }).strict(),
      execute: (c, i) => c.deleteEarning(i.companyId, i.employeeId, i.earningCode, i.startDate),
    }),
    defineTool(client, {
      name: "get_earning_by_code_and_date",
      description:
        "Get one earning by earning code and start date (GET /v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/earnings/{earningCode}/{startDate}",
      operationId: "getEarningByCodeAndDate",
      schema: z.object({ companyId, employeeId, earningCode, startDate }).strict(),
      execute: (c, i) => c.getEarningByCodeAndDate(i.companyId, i.employeeId, i.earningCode, i.startDate),
    }),
    defineTool(client, {
      name: "update_emergency_contacts",
      description:
        "Add or update the emergency contacts of an employee (PUT /v2/companies/{companyId}/employees/{employeeId}/emergencyContacts).",
      method: "PUT",
      path: "/v2/companies/{companyId}/employees/{employeeId}/emergencyContacts",
      operationId: "updateEmergencyContacts",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.updateEmergencyContacts(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "get_local_taxes",
      description:
        "Get all local taxes of an employee (GET /v2/companies/{companyId}/employees/{employeeId}/localTaxes).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/localTaxes",
      operationId: "getLocalTaxes",
      schema: z.object({ companyId, employeeId }).strict(),
      execute: (c, i) => c.getLocalTaxes(i.companyId, i.employeeId),
    }),
    defineTool(client, {
      name: "add_local_tax",
      description:
        "Add local tax information for an employee (POST /v2/companies/{companyId}/employees/{employeeId}/localTaxes).",
      method: "POST",
      path: "/v2/companies/{companyId}/employees/{employeeId}/localTaxes",
      operationId: "addLocalTax",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.addLocalTax(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "delete_local_tax",
      description:
        "Delete a local tax by tax code (DELETE /v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}).",
      method: "DELETE",
      path: "/v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}",
      operationId: "deleteLocalTax",
      schema: z.object({ companyId, employeeId, taxCode }).strict(),
      execute: (c, i) => c.deleteLocalTax(i.companyId, i.employeeId, i.taxCode),
    }),
    defineTool(client, {
      name: "get_local_tax",
      description:
        "Get the local taxes of an employee filtered by tax code (GET /v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/localTaxes/{taxCode}",
      operationId: "getLocalTax",
      schema: z.object({ companyId, employeeId, taxCode }).strict(),
      execute: (c, i) => c.getLocalTax(i.companyId, i.employeeId, i.taxCode),
    }),
    defineTool(client, {
      name: "update_non_primary_state_tax",
      description:
        "Add or update the non-primary state tax of an employee (PUT /v2/companies/{companyId}/employees/{employeeId}/nonprimaryStateTax).",
      method: "PUT",
      path: "/v2/companies/{companyId}/employees/{employeeId}/nonprimaryStateTax",
      operationId: "updateNonPrimaryStateTax",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.updateNonPrimaryStateTax(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "get_paystatement_details",
      description:
        "Get the pay statement details of an employee for a year (GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}",
      operationId: "getPaystatementDetails",
      schema: z.object({ companyId, employeeId, year, ...payStatementQuery }).strict(),
      execute: (c, i) =>
        c.getPaystatementDetails(i.companyId, i.employeeId, i.year, {
          pagesize: i.pagesize,
          pagenumber: i.pagenumber,
          includetotalcount: i.includetotalcount,
          codegroup: i.codegroup,
        }),
    }),
    defineTool(client, {
      name: "get_paystatement_details_by_check_date",
      description:
        "Get the pay statement details of an employee for a year and check date (GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}/{checkDate}).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/paystatement/details/{year}/{checkDate}",
      operationId: "getPaystatementDetailsByCheckDate",
      schema: z.object({ companyId, employeeId, year, checkDate, ...payStatementQuery }).strict(),
      execute: (c, i) =>
        c.getPaystatementDetailsByCheckDate(i.companyId, i.employeeId, i.year, i.checkDate, {
          pagesize: i.pagesize,
          pagenumber: i.pagenumber,
          includetotalcount: i.includetotalcount,
          codegroup: i.codegroup,
        }),
    }),
    defineTool(client, {
      name: "get_paystatement_summary",
      description:
        "Get the pay statement summary of an employee for a year (GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}",
      operationId: "getPaystatementSummary",
      schema: z.object({ companyId, employeeId, year, ...payStatementQuery }).strict(),
      execute: (c, i) =>
        c.getPaystatementSummary(i.companyId, i.employeeId, i.year, {
          pagesize: i.pagesize,
          pagenumber: i.pagenumber,
          includetotalcount: i.includetotalcount,
          codegroup: i.codegroup,
        }),
    }),
    defineTool(client, {
      name: "get_paystatement_summary_by_check_date",
      description:
        "Get the pay statement summary of an employee for a year and check date (GET /v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}/{checkDate}).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/paystatement/summary/{year}/{checkDate}",
      operationId: "getPaystatementSummaryByCheckDate",
      schema: z.object({ companyId, employeeId, year, checkDate, ...payStatementQuery }).strict(),
      execute: (c, i) =>
        c.getPaystatementSummaryByCheckDate(i.companyId, i.employeeId, i.year, i.checkDate, {
          pagesize: i.pagesize,
          pagenumber: i.pagenumber,
          includetotalcount: i.includetotalcount,
          codegroup: i.codegroup,
        }),
    }),
    defineTool(client, {
      name: "update_primary_state_tax",
      description:
        "Add or update the primary state tax of an employee (PUT /v2/companies/{companyId}/employees/{employeeId}/primaryStateTax).",
      method: "PUT",
      path: "/v2/companies/{companyId}/employees/{employeeId}/primaryStateTax",
      operationId: "updatePrimaryStateTax",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.updatePrimaryStateTax(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "get_sensitive_data",
      description:
        "Get the sensitive data of an employee (GET /v2/companies/{companyId}/employees/{employeeId}/sensitivedata).",
      method: "GET",
      path: "/v2/companies/{companyId}/employees/{employeeId}/sensitivedata",
      operationId: "getSensitiveData",
      schema: z.object({ companyId, employeeId }).strict(),
      execute: (c, i) => c.getSensitiveData(i.companyId, i.employeeId),
    }),
    defineTool(client, {
      name: "update_sensitive_data",
      description:
        "Add or update the sensitive data of an employee (PUT /v2/companies/{companyId}/employees/{employeeId}/sensitivedata).",
      method: "PUT",
      path: "/v2/companies/{companyId}/employees/{employeeId}/sensitivedata",
      operationId: "updateSensitiveData",
      schema: z.object({ companyId, employeeId, body: payload }).strict(),
      execute: (c, i) => c.updateSensitiveData(i.companyId, i.employeeId, i.body),
    }),
    defineTool(client, {
      name: "get_company_openapi",
      description:
        "Get the company-specific OpenAPI document, customized with company resource schemas (GET /v2/companies/{companyId}/openapi).",
      method: "GET",
      path: "/v2/companies/{companyId}/openapi",
      operationId: "getCompanyOpenApi",
      schema: z.object({ companyId }).strict(),
      execute: (c, i) => c.getCompanyOpenApi(i.companyId),
    }),
    defineTool(client, {
      name: "add_client_secret",
      description:
        "Obtain a new client secret using the code from the expiration notification email (POST /v2/credentials/secrets).",
      method: "POST",
      path: "/v2/credentials/secrets",
      operationId: "addClientSecret",
      schema: z
        .object({
          body: z
            .object({ code: z.string().min(1).describe("Code from the client credentials expiration email") })
            .strict(),
        })
        .strict(),
      execute: (c, i) => c.addClientSecret(i.body),
    }),
    defineTool(client, {
      name: "add_new_employee_to_web_link",
      description:
        "Send a partially completed new hire record to Web Link for correction and completion by an administrator (POST /v2/weblinkstaging/companies/{companyId}/employees/newemployees).",
      method: "POST",
      path: "/v2/weblinkstaging/companies/{companyId}/employees/newemployees",
      operationId: "addNewEmployeeToWebLink",
      schema: z.object({ companyId, body: payload }).strict(),
      execute: (c, i) => c.addNewEmployeeToWebLink(i.companyId, i.body),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: PaylocityClient): McpServer {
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
        return { content: [{ type: "text", text: `Unknown tool: ${name}` }], isError: true };
      }
      return tool.handler(input);
    },
  };
}

/** Tool catalogue of the default server instance (100% of OpenAPI operations). */
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new PaylocityClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new PaylocityClient());

export type { ClientOptions };
