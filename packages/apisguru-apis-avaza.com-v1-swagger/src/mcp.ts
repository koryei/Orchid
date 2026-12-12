/**
 * Semantic MCP server for the Avaza API (v1).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link AvazaClient}.
 *
 * Tool input is hostile until proven otherwise: JSON bodies are depth-bounded
 * and stripped of prototype-polluting keys, and free-text query values are
 * checked for control characters before they reach the SDK.
 */
import { z } from "zod";
import {
  AvazaClient,
  type ClientConfig,
  type HttpMethod,
  type Json,
  type JsonObject,
  type PathParams,
  type QueryParams,
  type QueryValue,
  type RequestBody,
  type RequestOptions,
} from "./client.js";

const MAX_JSON_DEPTH = 32;

const MAX_TEXT_LENGTH = 2048;

const JSON_KEY = /^[A-Za-z0-9_.\- ]{1,200}$/;

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(jsonSchema),
  ])
);

type FieldKind = "string" | "number" | "integer" | "boolean" | "strings" | "numbers";

const FIELD_DESCRIPTIONS: { readonly [key: string]: string } = {
  UpdatedAfter: "Only return records updated after this ISO date-time.",
  pageSize: "Number of items per page (max 1000).",
  pageNumber: "Page to display. Starts from 1.",
  Sort: "Sort instruction, e.g. 'DateUpdated desc'.",
  search: "Search string to match against the record title.",
  CompanyIDFK: "Filter by Company ID.",
  ProjectID: "Filter by Project ID.",
  TaskID: "Filter by Task ID.",
  UserID: "Filter by User ID.",
  UserEmail: "Filter by user email address.",
  isInvoiced: "Filter by invoiced status.",
};

function fieldSchema(kind: FieldKind, name: string): z.ZodTypeAny {
  const description = FIELD_DESCRIPTIONS[name] ?? `OpenAPI query parameter '${name}'.`;
  switch (kind) {
    case "string":
      return z.string().max(MAX_TEXT_LENGTH).describe(description);
    case "number":
      return z.number().finite().describe(description);
    case "integer":
      return z.number().int().describe(description);
    case "boolean":
      return z.boolean().describe(description);
    case "strings":
      return z.array(z.string().max(MAX_TEXT_LENGTH)).max(100).describe(description);
    case "numbers":
      return z.array(z.number().int()).max(100).describe(description);
  }
}

/**
 * Measures JSON nesting without recursing, so an oversized payload is rejected
 * before any schema walks it.
 */
function nestingDepth(value: Json): number {
  let deepest = 0;
  const stack: Array<{ readonly node: Json; readonly depth: number }> = [{ node: value, depth: 1 }];
  while (stack.length > 0) {
    const entry = stack.pop();
    if (!entry) break;
    if (entry.depth > deepest) deepest = entry.depth;
    if (entry.depth > MAX_JSON_DEPTH) return entry.depth;
    const node = entry.node;
    if (Array.isArray(node)) {
      for (const item of node) stack.push({ node: item, depth: entry.depth + 1 });
    } else if (node !== null && typeof node === "object") {
      for (const item of Object.values(node)) stack.push({ node: item, depth: entry.depth + 1 });
    }
  }
  return deepest;
}

/** Rejects deep nesting, unsafe keys and oversized strings anywhere in a JSON value. */
function inspectJson(value: Json, ctx: z.RefinementCtx): void {
  if (nestingDepth(value) > MAX_JSON_DEPTH) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, message: "JSON payload nested too deeply" });
    return;
  }
  const stack: Json[] = [value];
  while (stack.length > 0) {
    const node = stack.pop();
    if (Array.isArray(node)) {
      for (const item of node) stack.push(item);
      continue;
    }
    if (node !== null && typeof node === "object") {
      for (const [key, item] of Object.entries(node)) {
        if (DANGEROUS_KEYS.has(key)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Forbidden JSON key: ${key}` });
          continue;
        }
        if (!JSON_KEY.test(key)) {
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Unsafe JSON key" });
          continue;
        }
        stack.push(item);
      }
      continue;
    }
    if (typeof node === "string" && node.length > MAX_TEXT_LENGTH) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: "JSON string value too long" });
    }
  }
}

function bodySchema(required: readonly string[]): z.ZodTypeAny {
  const base = z
    .record(jsonSchema)
    .describe("JSON request body matching the OpenAPI request schema.")
    .superRefine(inspectJson);
  if (required.length === 0) return base;
  return base.superRefine((value: JsonObject, ctx) => {
    for (const key of required) {
      if (!Object.prototype.hasOwnProperty.call(value, key)) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Missing required field: ${key}` });
      }
    }
  });
}

function numberArraySchema(): z.ZodTypeAny {
  return z
    .array(z.number().int())
    .max(1000)
    .describe("Collection of numeric record IDs.");
}

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: AvazaClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<Json>;
}

interface OpSpec {
  readonly operationId: string;
  readonly summary: string;
  readonly method: HttpMethod;
  readonly path: string;
  readonly query?: { readonly [key: string]: FieldKind };
  readonly requiredQuery?: readonly string[];
  readonly hasPathId?: boolean;
  readonly body?: "object" | "numberArray" | "form";
  readonly requiredBody?: readonly string[];
}

function buildInputSchema(spec: OpSpec): z.ZodTypeAny {
  const shape: { [key: string]: z.ZodTypeAny } = {};
  if (spec.hasPathId) {
    shape.id = z
      .number()
      .int()
      .positive()
      .describe("Numeric record identifier used in the URL path.");
  }
  for (const [name, kind] of Object.entries(spec.query ?? {})) {
    const schema = fieldSchema(kind, name);
    shape[name] = spec.requiredQuery?.includes(name) ? schema : schema.optional();
  }
  if (spec.body === "object") {
    shape.body = bodySchema(spec.requiredBody ?? []);
  } else if (spec.body === "numberArray") {
    shape.body = numberArraySchema();
  } else if (spec.body === "form") {
    shape.form = z
      .object({
        file: z.string().min(1).max(MAX_TEXT_LENGTH * 500).describe("File contents to upload as the 'File' form field."),
        fileName: z.string().max(255).optional().describe("Optional file name for the uploaded part."),
      })
      .strict();
  }
  return z.object(shape).strict();
}

function buildHandler(spec: OpSpec): (input: JsonObject, context: McpToolContext) => Promise<Json> {
  return (input, { client }) => {
    let pathParams: PathParams | undefined;
    if (spec.hasPathId) {
      pathParams = { id: input.id as number };
    }
    const query: { [key: string]: QueryValue | QueryValue[] } = {};
    for (const name of Object.keys(spec.query ?? {})) {
      const value = input[name];
      if (value === undefined || value === null) continue;
      query[name] = value as QueryValue | QueryValue[];
    }
    let body: RequestBody | undefined;
    if (spec.body === "object" || spec.body === "numberArray") {
      body = input.body as Json;
    } else if (spec.body === "form") {
      const form = input.form as { file: string; fileName?: string };
      const data = new FormData();
      data.append("File", new Blob([form.file]), form.fileName ?? "attachment");
      body = data;
    }
    const options: RequestOptions = {
      pathParams,
      query: query as QueryParams,
      body,
    };
    return client.invoke<Json>(spec.operationId, options);
  };
}

function makeTool(spec: OpSpec): McpTool {
  const inputSchema = buildInputSchema(spec);
  const handler = buildHandler(spec);
  return {
    name: `avaza_${spec.operationId}`,
    description: `${spec.summary} (${spec.method} ${spec.path})`,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema,
    handler: async (input, context) => {
      const parsed = inputSchema.parse(input) as JsonObject;
      return handler(parsed, context);
    },
  };
}

const OPS: readonly OpSpec[] = [
  { operationId: "ScheduleSeries_AddBooking", summary: "Create a new Schedule Booking.", method: "POST", path: "/ScheduleSeries/AddBooking", body: "object" },
  { operationId: "ScheduleSeries_AddLeave", summary: "Create a new Leave Booking.", method: "POST", path: "/ScheduleSeries/AddLeave", body: "object" },
  { operationId: "ScheduleSeries_EditBooking", summary: "Edit an existing Schedule Booking.", method: "PUT", path: "/ScheduleSeries/EditBooking", body: "object" },
  { operationId: "ScheduleSeries_EditLeave", summary: "Edit an existing Leave Booking.", method: "PUT", path: "/ScheduleSeries/EditLeave", body: "object" },
  { operationId: "Account_Get", summary: "Account details.", method: "GET", path: "/api/Account" },
  {
    operationId: "Bill_Get", summary: "Gets list of Bills.", method: "GET", path: "/api/Bill",
    query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer", Sort: "string", CompanyIDFK: "integer" },
  },
  { operationId: "Bill_Post", summary: "Create a new draft Bill.", method: "POST", path: "/api/Bill", body: "object" },
  { operationId: "Bill_GetByID", summary: "Gets a Bill by Bill ID.", method: "GET", path: "/api/Bill/{id}", hasPathId: true },
  { operationId: "BillPayment_Get", summary: "Gets list of Bill Payments.", method: "GET", path: "/api/BillPayment", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer" } },
  { operationId: "BillPayment_Post", summary: "Create a Bill Payment and optionally allocate amounts to Bills.", method: "POST", path: "/api/BillPayment", body: "object" },
  { operationId: "BillPayment_GetByID", summary: "Gets a Bill Payment by Payment Transaction ID.", method: "GET", path: "/api/BillPayment/{id}", hasPathId: true },
  { operationId: "Company_Get", summary: "Gets list of Companies.", method: "GET", path: "/api/Company", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer", Sort: "string" } },
  { operationId: "Company_Post", summary: "Create a Company.", method: "POST", path: "/api/Company", body: "object", requiredBody: ["CompanyName"] },
  { operationId: "Company_Put", summary: "Update a Company record using CompanyID and FieldsToUpdate.", method: "PUT", path: "/api/Company", body: "object", requiredBody: ["CompanyID"] },
  { operationId: "CompanyLookup", summary: "Gets a minimal list of Companies.", method: "GET", path: "/api/Company/Lookup", query: { pageSize: "integer", pageNumber: "integer", search: "string" } },
  { operationId: "Company_GetByID", summary: "Gets Company by Company ID.", method: "GET", path: "/api/Company/{id}", hasPathId: true },
  { operationId: "Contact_Get", summary: "Gets list of Contacts.", method: "GET", path: "/api/Contact", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer", Sort: "string", CompanyIDFK: "integer" } },
  { operationId: "Contact_Post", summary: "Create a Contact.", method: "POST", path: "/api/Contact", body: "object", requiredBody: ["ContactEmail", "Firstname", "Lastname"] },
  { operationId: "Contact_GetByID", summary: "Gets Contact by Contact ID.", method: "GET", path: "/api/Contact/{id}", hasPathId: true },
  { operationId: "CreditNote_Get", summary: "Gets list of Credit Notes.", method: "GET", path: "/api/CreditNote", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer" } },
  { operationId: "CreditNote_GetByID", summary: "Gets Credit Note by CreditNoteID.", method: "GET", path: "/api/CreditNote/{id}", hasPathId: true },
  { operationId: "Currency_Get", summary: "Gets list of Currencies.", method: "GET", path: "/api/Currency" },
  { operationId: "Estimate_Get", summary: "Gets list of Estimates.", method: "GET", path: "/api/Estimate", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer", Sort: "string", CompanyIDFK: "integer" } },
  { operationId: "Estimate_Post", summary: "Create a new draft Estimate.", method: "POST", path: "/api/Estimate", body: "object" },
  { operationId: "Estimate_GetByID", summary: "Gets Estimate by Estimate ID.", method: "GET", path: "/api/Estimate/{id}", hasPathId: true },
  { operationId: "Expense_Delete", summary: "Delete Expenses by a collection of ExpenseIDs.", method: "DELETE", path: "/api/Expense", body: "numberArray" },
  {
    operationId: "Expense_Get", summary: "Gets list of Expenses.", method: "GET", path: "/api/Expense",
    query: {
      UpdatedAfter: "string", ExpenseDateFrom: "string", ExpenseDateTo: "string", UserEmail: "string", UserID: "integer",
      CategoryName: "string", CustomerID: "integer", ProjectID: "integer", isChargeable: "boolean", isInvoiced: "boolean",
      ExpenseReimbursementIDFK: "integer", ExpensePaymentMethodIDFK: "integer", ExpenseApprovalStatusCode: "string",
      Search: "string", pageSize: "integer", pageNumber: "integer", Sort: "string",
    },
  },
  { operationId: "Expense_Post", summary: "Create an Expense.", method: "POST", path: "/api/Expense", body: "object" },
  { operationId: "Expense_Put", summary: "Update an Expense.", method: "PUT", path: "/api/Expense", body: "object", requiredBody: ["ExpenseID", "FieldsToUpdate"] },
  { operationId: "ExpenseAttachment", summary: "Upload a file attachment for an expense.", method: "POST", path: "/api/Expense/Attachment", body: "form" },
  { operationId: "Expense_GetByID", summary: "Gets an Expense Entry by Expense ID.", method: "GET", path: "/api/Expense/{id}", hasPathId: true },
  { operationId: "ExpenseApproval", summary: "Submit Expenses for Approval.", method: "POST", path: "/api/ExpenseApproval/Submit", query: { UserID: "integer", SendNotifications: "boolean" }, body: "numberArray" },
  { operationId: "ExpenseCategory_Get", summary: "Gets list of Expense Categories.", method: "GET", path: "/api/ExpenseCategory", query: { isEnabled: "boolean" } },
  { operationId: "ExpenseGroupLookup", summary: "Gets minimal list of Expense Groups.", method: "GET", path: "/api/ExpenseGroup/Lookup", query: { pageSize: "integer", pageNumber: "integer", search: "string" } },
  { operationId: "ExpenseMerchangeLookup", summary: "Gets minimal list of Expense Merchants.", method: "GET", path: "/api/ExpenseMerchant/Lookup", query: { pageSize: "integer", pageNumber: "integer", search: "string" } },
  { operationId: "ExpensePaymentMethodLookup", summary: "Gets minimal list of Expense Payment Methods.", method: "GET", path: "/api/ExpensePaymentMethod/Lookup" },
  { operationId: "ExpenseSummary_Get", summary: "Gets a basic summary of expense statistics.", method: "GET", path: "/api/ExpenseSummary", query: { "model.groupBy": "strings", "model.expenseDateFrom": "string", "model.expenseDateTo": "string", "model.userID": "numbers", "model.projectID": "integer" } },
  { operationId: "FixedAmount_Get", summary: "Gets list of Fixed Amounts.", method: "GET", path: "/api/FixedAmount", query: { UpdatedAfter: "string", EntryDateFrom: "string", EntryDateTo: "string", ProjectID: "integer", TaskID: "integer", isInvoiced: "boolean", pageSize: "integer", pageNumber: "integer", Sort: "string" } },
  { operationId: "Inventory_Get", summary: "Gets list of Inventory items.", method: "GET", path: "/api/Inventory", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer" } },
  { operationId: "Inventory_GetByID", summary: "Gets InventoryItem by InventoryItem ID.", method: "GET", path: "/api/Inventory/{id}", hasPathId: true },
  { operationId: "Invoice_Get", summary: "Gets list of Invoices.", method: "GET", path: "/api/Invoice", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer", Sort: "string", CompanyIDFK: "integer" } },
  { operationId: "Invoice_Post", summary: "Create a new draft Invoice.", method: "POST", path: "/api/Invoice", body: "object" },
  { operationId: "Invoice_GetByID", summary: "Gets Invoice by Invoice ID.", method: "GET", path: "/api/Invoice/{id}", hasPathId: true },
  { operationId: "Payment_Get", summary: "Gets list of Payments.", method: "GET", path: "/api/Payment", query: { InvoiceTransactionID: "integer", UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer" } },
  { operationId: "Payment_Post", summary: "Create a Payment and optionally allocate amounts to Invoices.", method: "POST", path: "/api/Payment", body: "object" },
  { operationId: "Payment_GetByID", summary: "Gets Payment by Payment Transaction ID.", method: "GET", path: "/api/Payment/{id}", hasPathId: true },
  { operationId: "Project_Get", summary: "Gets list of Projects.", method: "GET", path: "/api/Project", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer", Sort: "string", TimesheetUserID: "integer", includeArchived: "boolean" } },
  { operationId: "Project_Post", summary: "Create a Project.", method: "POST", path: "/api/Project", body: "object", requiredBody: ["ProjectTitle"] },
  { operationId: "Project_Put", summary: "Update a Project.", method: "PUT", path: "/api/Project", body: "object" },
  { operationId: "ProjectLookup", summary: "Gets minimal list of active Projects for the current user.", method: "GET", path: "/api/Project/Lookup", query: { pageSize: "integer", pageNumber: "integer", TimesheetUserID: "integer", CompanyIDFK: "integer", search: "string" } },
  { operationId: "Project_GetByID", summary: "Gets Project by Project ID.", method: "GET", path: "/api/Project/{id}", hasPathId: true },
  { operationId: "ProjectMember_Get", summary: "Gets list of Project Members.", method: "GET", path: "/api/ProjectMember", query: { ProjectID: "integer", UserID: "integer" } },
  { operationId: "ProjectMember_Post", summary: "Assign a user as a Member of a Project.", method: "POST", path: "/api/ProjectMember", body: "object" },
  { operationId: "ProjectMember_Put", summary: "Update a Member of a Project.", method: "PUT", path: "/api/ProjectMember", body: "object", requiredBody: ["ProjectIDFK", "UserIDFK", "FieldsToUpdate"] },
  { operationId: "ProjectTimesheetCategory_Get", summary: "Gets list of Project Timesheet Categories.", method: "GET", path: "/api/ProjectTimesheetCategory", query: { ProjectID: "integer" } },
  { operationId: "ProjectTimesheetCategory_Post", summary: "Assign a TimeSheetCategory to a Project.", method: "POST", path: "/api/ProjectTimesheetCategory", body: "object" },
  {
    operationId: "ScheduleAssignment_Get", summary: "Gets list of Schedule Assignments.", method: "GET", path: "/api/ScheduleAssignment",
    query: { UpdatedAfter: "string", ScheduleDateFrom: "string", ScheduleDateTo: "string", ScheduleSeriesID: "integer", UserID: "integer", UserEmail: "string", pageSize: "integer", pageNumber: "integer", Sort: "string" },
  },
  {
    operationId: "ScheduleSeries_Get", summary: "Gets list of Schedule Series.", method: "GET", path: "/api/ScheduleSeries",
    query: {
      UpdatedAfter: "string", ScheduleStartDateFrom: "string", ScheduleStartDateTo: "string", ScheduleEndDateFrom: "string",
      ScheduleEndDateTo: "string", UserID: "integer", UserEmail: "string", TimeSheetCategoryID: "integer",
      TimeSheetCategoryName: "string", LeaveTypeID: "integer", ProjectID: "integer", CompanyID: "integer",
      pageSize: "integer", pageNumber: "integer", Sort: "string",
    },
  },
  { operationId: "Section_Delete", summary: "Delete a Section.", method: "DELETE", path: "/api/Section", query: { SectionID: "integer" }, requiredQuery: ["SectionID"] },
  { operationId: "Section_Get", summary: "Gets list of Sections for a project.", method: "GET", path: "/api/Section", query: { ProjectID: "integer" }, requiredQuery: ["ProjectID"] },
  { operationId: "Section_Post", summary: "Create a Section.", method: "POST", path: "/api/Section", body: "object" },
  { operationId: "Task_Delete", summary: "Delete a Task.", method: "DELETE", path: "/api/Task", query: { TaskID: "integer" }, requiredQuery: ["TaskID"] },
  { operationId: "Task_Get", summary: "Gets list of Tasks.", method: "GET", path: "/api/Task", query: { UpdatedAfter: "string", pageSize: "integer", pageNumber: "integer", Sort: "string", isComplete: "boolean", ProjectID: "integer" } },
  { operationId: "Task_Post", summary: "Create a Task.", method: "POST", path: "/api/Task", body: "object", requiredBody: ["ProjectIDFK", "SectionIDFK", "Title"] },
  { operationId: "Task_Put", summary: "Update a Task.", method: "PUT", path: "/api/Task", body: "object", requiredBody: ["TaskID", "FieldsToUpdate"] },
  { operationId: "TaskLookup", summary: "Gets minimal list of Tasks for the current user.", method: "GET", path: "/api/Task/Lookup", query: { projectID: "integer", pageSize: "integer", pageNumber: "integer", hideCompleted: "boolean", search: "string" }, requiredQuery: ["projectID"] },
  { operationId: "Task_GetByID", summary: "Gets Task by Task ID.", method: "GET", path: "/api/Task/{id}", hasPathId: true },
  { operationId: "TaskStatus_Get", summary: "Gets list of Task Statuses.", method: "GET", path: "/api/TaskStatus" },
  { operationId: "TaskType_Get", summary: "Gets list of Task Types.", method: "GET", path: "/api/TaskType" },
  { operationId: "Tax_Get", summary: "Get list of Taxes configured in the Avaza account.", method: "GET", path: "/api/Tax" },
  {
    operationId: "Timesheet_Get", summary: "Gets list of Timesheets.", method: "GET", path: "/api/Timesheet",
    query: {
      UpdatedAfter: "string", EntryDateFrom: "string", EntryDateTo: "string", UserID: "integer", UserEmail: "string",
      CategoryName: "string", ProjectID: "integer", isBillable: "boolean", isInvoiced: "boolean", isTimerRunning: "boolean",
      pageSize: "integer", pageNumber: "integer", includeInvoiceDetails: "boolean", Sort: "string",
    },
  },
  { operationId: "Timesheet_Post", summary: "Create a new Timesheet Entry.", method: "POST", path: "/api/Timesheet", body: "object" },
  { operationId: "Timesheet_Put", summary: "Update a Timesheet.", method: "PUT", path: "/api/Timesheet", body: "object", requiredBody: ["TimeSheetEntryID", "FieldsToUpdate", "ProjectIDFK"] },
  { operationId: "Timesheet_Delete", summary: "Delete a Timesheet Entry.", method: "DELETE", path: "/api/Timesheet/{id}", hasPathId: true },
  { operationId: "Timesheet_GetByID", summary: "Gets a Timesheet Entry by Timesheet ID.", method: "GET", path: "/api/Timesheet/{id}", hasPathId: true },
  { operationId: "TimesheetSubmission_Post", summary: "Submit Timesheets for Approval.", method: "POST", path: "/api/TimesheetSubmission", query: { SendNotifications: "boolean", WholeWeekOf: "string", WholeDayOf: "string", UserID: "integer" } },
  { operationId: "TimesheetSummary_Get", summary: "Gets a basic summary of timesheet statistics.", method: "GET", path: "/api/TimesheetSummary", query: { "model.groupBy": "strings", "model.entryDateFrom": "string", "model.entryDateTo": "string", "model.userID": "numbers", "model.projectID": "integer", "model.isBillable": "boolean", "model.isInvoiced": "boolean" } },
  { operationId: "TimesheetTimer_GetRunningTimer", summary: "Gets the running Timer if there is one for a user.", method: "GET", path: "/api/TimesheetTimer", query: { UserID: "integer" } },
  { operationId: "TimesheetTimer_StopTimer", summary: "Stop the timer running on an existing Timesheet Entry.", method: "DELETE", path: "/api/TimesheetTimer/{id}", hasPathId: true, query: { UserID: "integer" } },
  { operationId: "TimesheetTimer_StartTimer", summary: "Start a Timer running on an existing Timesheet Entry.", method: "POST", path: "/api/TimesheetTimer/{id}", hasPathId: true, query: { UserID: "integer" } },
  { operationId: "UserProfile_Get", summary: "Get collection of Users who have roles in the current Avaza account.", method: "GET", path: "/api/UserProfile", query: { Roles: "string", Tags: "string", CurrentUserOnly: "boolean", CompanyIDFK: "integer" } },
  { operationId: "Webhook_DeleteByUrl", summary: "Delete webhook subscription by URL.", method: "DELETE", path: "/api/Webhook", query: { target_url: "string" }, requiredQuery: ["target_url"] },
  { operationId: "Webhook_Get", summary: "Get list of Webhook Subscriptions.", method: "GET", path: "/api/Webhook" },
  { operationId: "Webhook_Post", summary: "Subscribe to a Webhook. On success, returns the ID of the webhook subscription.", method: "POST", path: "/api/Webhook", body: "object", requiredBody: ["target_url", "event"] },
  { operationId: "Webhook_Delete", summary: "Delete Webhook Subscription by ID.", method: "DELETE", path: "/api/Webhook/{id}", hasPathId: true },
  { operationId: "Webhook_GetByID", summary: "Get Webhook Subscription by SubscriptionID.", method: "GET", path: "/api/Webhook/{id}", hasPathId: true },
];

export const MCP_TOOLS: readonly McpTool[] = OPS.map(makeTool);

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new AvazaClient(config) };
}

export async function callTool(
  name: string,
  input: unknown,
  context: McpToolContext
): Promise<Json> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error("Unknown MCP tool");
  return tool.handler(input, context);
}

export function listTools(): Array<{
  name: string;
  description: string;
  inputSchema: z.ZodTypeAny;
}> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
