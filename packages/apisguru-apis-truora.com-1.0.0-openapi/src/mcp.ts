import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckInput,
  type ClientOptions,
  type ScoreConfigInput,
} from "./client";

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

/** Semantic MCP server exposing every operation of the Truora Checks API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-truora.com-1.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const checkId = z.string().min(1).describe("Check ID, e.g. CHK429a0a41c683451bc40146b297748932");
const reportId = z.string().min(1).describe("Report ID");
const hookId = z.string().min(1).describe("Hook ID, e.g. HOKea1ad1c5ef5cbf730432980bb9cf3afd");
const continuousCheckId = z.string().min(1).describe("Continuous check ID, e.g. CCK9cb5004dd7404a934bb44b31948d515d");
const startKey = z.string().optional().describe("Start key value for pagination");

const country = z
  .string()
  .min(1)
  .describe("Country code, one of ALL, BR, CL, CO, CR, EC, MX, PE, AR");

const datasetWeights = {
  dataset_affiliations_and_insurances: z.number().min(0).max(1).optional(),
  dataset_alert_in_media: z.number().min(0).max(1).optional(),
  dataset_business_background: z.number().min(0).max(1).optional(),
  dataset_criminal_record: z.number().min(0).max(1).optional(),
  dataset_driving_licenses: z.number().min(0).max(1).optional(),
  dataset_international_background: z.number().min(0).max(1).optional(),
  dataset_legal_background: z.number().min(0).max(1).optional(),
  dataset_personal_identity: z.number().min(0).max(1).optional(),
  dataset_professional_background: z.number().min(0).max(1).optional(),
  dataset_taxes_and_finances: z.number().min(0).max(1).optional(),
  dataset_traffic_fines: z.number().min(0).max(1).optional(),
  dataset_vehicle_information: z.number().min(0).max(1).optional(),
  dataset_vehicle_permits: z.number().min(0).max(1).optional(),
};

const behaviorSchema = z
  .object({
    first_name: z.string().min(1).describe("Reported person first name"),
    last_name: z.string().min(1).describe("Reported person last name"),
    document_id: z.string().min(1).describe("Person document ID"),
    document_type: z.string().min(1).describe("Document type, e.g. national-id"),
    country: z.string().min(1).describe("Document country, e.g. co"),
    reason: z.string().min(1).describe("Report reason, e.g. theft or good-reputation"),
    birth_date: z.string().min(1).describe("Birth date (ISO-8601 date-time)"),
    feedback_date: z.string().min(1).describe("Behavior report date (ISO-8601 date-time)"),
    email: z.string().min(1).describe("Reported person e-mail"),
    phone_number: z.string().optional().describe("Phone number of the reported person"),
  })
  .strict();

const createCheckSchema = z
  .object({
    country,
    type: z
      .string()
      .min(1)
      .describe("Background check type: person, vehicle, company or a custom type name"),
    national_id: z.string().optional().describe("National ID"),
    foreign_id: z.string().optional().describe("Person foreign ID"),
    passport: z.string().optional().describe("Person passport"),
    first_name: z.string().optional().describe("Person or entity first name"),
    last_name: z.string().optional().describe("Person or entity last name"),
    date_of_birth: z.string().optional().describe("Person birthdate (YYYY-MM-DD)"),
    issue_date: z.string().optional().describe("Document issue date (YYYY-MM-DD)"),
    phone_number: z.string().optional().describe("Person phone number"),
    license_plate: z.string().optional().describe("Vehicle license plate"),
    owner_document_id: z.string().optional().describe("National ID of the vehicle owner"),
    owner_document_type: z.string().optional().describe("National ID, foreign ID, or tax ID"),
    payment_date: z.string().optional().describe("Vehicle circulation permit payment day"),
    driver_license: z.string().optional().describe("Driver's license number"),
    region: z.string().optional().describe("Brazilian region code, e.g. SP"),
    tax_id: z.string().optional().describe("Company ID used for tax payments"),
    company_name: z.string().optional().describe("Company name"),
    report_id: z.string().optional().describe("Report ID the check is inserted into"),
    state_id: z.string().optional().describe("RG issuing state (Brazil)"),
    vehicle_id: z.string().optional().describe("Vehicle identifier"),
    verification_code: z.string().optional().describe("Peru criminal record verification code"),
    watch: z.string().optional().describe("Recurring revision frequency, e.g. 3d or 2w"),
    user_authorized: z.boolean().optional().describe("Validation authorization flag"),
    force_creation: z.boolean().optional().describe("Force a brand new check creation"),
    pep: z.string().optional().describe("PEP number for Venezuelans in Colombia"),
    ptp: z.string().optional().describe("PTP number for Venezuelans in Peru"),
    native_country: z.string().optional().describe("Country of birth"),
    birth_certificate: z.string().optional().describe("Person birth certificate"),
    professional_card: z.string().optional().describe("Professional ID card"),
    diplomatic_id: z.string().optional().describe("Diplomatic ID"),
    escrow: z.string().optional().describe("Colombian escrow"),
    priority: z
      .enum(["low", "medium", "high"])
      .optional()
      .describe("Truora-Priority header value, medium by default"),
  })
  .strict();

const scoreConfigSchema = z
  .object({
    type: z.string().min(1).describe("Score configuration name"),
    country,
    ...datasetWeights,
  })
  .strict();

const continuousCheckSchema = z
  .object({
    check_id: z.string().optional().describe("Background check processed recurrently"),
    frequency: z.string().optional().describe("Time between checks, e.g. 1m or 2w"),
    status: z.string().optional().describe("enabled or disabled"),
  })
  .strict();

const continuousCheckUpdateSchema = z
  .object({
    continuous_check_id: continuousCheckId,
    status: z.enum(["enabled", "disabled"]).describe("Continuous check status"),
    frequency: z.string().min(1).describe("Time between checks"),
  })
  .strict();

const hookSchema = z
  .object({
    event_type: z.enum(["all", "check", "continuous_check"]).describe("Subscribed entity events"),
    subscriber_type: z.enum(["web", "email"]).describe("Notification channel"),
    actions: z.array(z.string()).optional().describe("created, started, finished"),
    status: z.enum(["enabled", "disabled"]).optional(),
    subscriber_address: z.string().optional().describe("E-mail address for email hooks"),
    subscriber_language: z.string().optional().describe("Notification language code"),
    subscriber_name: z.string().optional().describe("Name of the person notified"),
    subscriber_url: z.string().optional().describe("Endpoint URL for web hooks"),
  })
  .strict();

const updateHookSchema = hookSchema.extend({ hook_id: hookId }).strict();

const reportSchema = z.object({ name: z.string().min(1).describe("Report name") }).strict();

const batchUploadSchema = z
  .object({
    report_id: reportId,
    files: z
      .array(
        z
          .object({
            name: z.string().min(1).describe("File name, e.g. checks.csv"),
            content: z.string().describe("Raw text content of the file"),
          })
          .strict()
      )
      .min(1)
      .describe("Files to upload (Excel or CSV text)"),
  })
  .strict();

const emptySchema = z.object({}).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "report_behavior",
      description:
        "Report a person behavior (positive or negative) used to feed Truora's reputational score. POST /v1/behavior.",
      method: "POST",
      path: "/v1/behavior",
      operationId: "reportBehavior",
      inputSchema: behaviorSchema,
      handler: (input) => run(behaviorSchema, input, (parsed) => client.reportBehavior(parsed)),
    },
    {
      name: "list_checks",
      description:
        "List the existing background checks of the account or of a given report. GET /v1/checks.",
      method: "GET",
      path: "/v1/checks",
      operationId: "listChecks",
      inputSchema: z
        .object({ start_key: startKey, report_id: z.string().optional().describe("Report ID") })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({ start_key: startKey, report_id: z.string().optional() })
            .strict(),
          input,
          (parsed) => client.listChecks(parsed)
        ),
    },
    {
      name: "create_check",
      description:
        "Create a background check for a person, vehicle or company and queue it for processing. POST /v1/checks.",
      method: "POST",
      path: "/v1/checks",
      operationId: "createCheck",
      inputSchema: createCheckSchema,
      handler: (input) =>
        run(createCheckSchema, input, ({ priority, ...body }) =>
          client.createCheck(body as CheckInput, { priority })
        ),
    },
    {
      name: "get_health_dashboard",
      description:
        "Get the status of the databases backing the checks for a country and timestamp. GET /v1/checks/health.",
      method: "GET",
      path: "/v1/checks/health",
      operationId: "GetHealthDashboard",
      inputSchema: z
        .object({
          country: z.string().optional().describe("Country in ISO 3166, uppercase"),
          unixTimestampSeconds: z.string().optional().describe("Unix timestamp in seconds"),
          unixtimezoneOffsetSeconds: z
            .string()
            .optional()
            .describe("Offset between local time and UTC in seconds"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              country: z.string().optional(),
              unixTimestampSeconds: z.string().optional(),
              unixtimezoneOffsetSeconds: z.string().optional(),
            })
            .strict(),
          input,
          (parsed) => client.getHealthDashboard(parsed)
        ),
    },
    {
      name: "get_check",
      description: "Fetch the full result of a background check by ID. GET /v1/checks/{check_id}.",
      method: "GET",
      path: "/v1/checks/{check_id}",
      operationId: "getCheck",
      inputSchema: z.object({ check_id: checkId }).strict(),
      handler: (input) =>
        run(z.object({ check_id: checkId }).strict(), input, (parsed) =>
          client.getCheck(parsed.check_id)
        ),
    },
    {
      name: "list_check_details",
      description:
        "List every detail record associated with a check, optionally localized. GET /v1/checks/{check_id}/details.",
      method: "GET",
      path: "/v1/checks/{check_id}/details",
      operationId: "listCheckDetails",
      inputSchema: z
        .object({
          check_id: checkId,
          start_key: startKey,
          lang: z.string().optional().describe("Preferred language for details"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              check_id: checkId,
              start_key: startKey,
              lang: z.string().optional(),
            })
            .strict(),
          input,
          (parsed) =>
            client.listCheckDetails(parsed.check_id, {
              start_key: parsed.start_key,
              lang: parsed.lang,
            })
        ),
    },
    {
      name: "get_pdf",
      description: "Download the PDF of a check in the requested language. GET /v1/checks/{check_id}/pdf.",
      method: "GET",
      path: "/v1/checks/{check_id}/pdf",
      operationId: "getPDF",
      inputSchema: z
        .object({
          check_id: checkId,
          lang: z.string().optional().describe("PDF language, Spanish by default"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ check_id: checkId, lang: z.string().optional() }).strict(),
          input,
          async (parsed) => {
            const pdf = await client.getPdf(parsed.check_id, { lang: parsed.lang });
            return await pdf.text();
          }
        ),
    },
    {
      name: "create_pdf",
      description:
        "Create a PDF containing the results of a check and return its download path. POST /v1/checks/{check_id}/pdf.",
      method: "POST",
      path: "/v1/checks/{check_id}/pdf",
      operationId: "CreatePDF",
      inputSchema: z.object({ check_id: checkId }).strict(),
      handler: (input) =>
        run(z.object({ check_id: checkId }).strict(), input, (parsed) =>
          client.createPdf(parsed.check_id)
        ),
    },
    {
      name: "list_score_configs",
      description: "List the custom score configurations of the account. GET /v1/config.",
      method: "GET",
      path: "/v1/config",
      operationId: "listScoreConfigs",
      inputSchema: z.object({ start_key: startKey }).strict(),
      handler: (input) =>
        run(z.object({ start_key: startKey }).strict(), input, (parsed) =>
          client.listScoreConfigs({ start_key: parsed.start_key })
        ),
    },
    {
      name: "create_score_config",
      description:
        "Create a custom score configuration weighting each dataset for a country. POST /v1/config.",
      method: "POST",
      path: "/v1/config",
      operationId: "createScoreConfig",
      inputSchema: scoreConfigSchema,
      handler: (input) =>
        run(scoreConfigSchema, input, (parsed) =>
          client.createScoreConfig(parsed as ScoreConfigInput)
        ),
    },
    {
      name: "update_custom_type",
      description: "Update a custom type; person, vehicle and company are immutable. PUT /v1/config.",
      method: "PUT",
      path: "/v1/config",
      operationId: "UpdateCustomType",
      inputSchema: scoreConfigSchema,
      handler: (input) =>
        run(scoreConfigSchema, input, (parsed) =>
          client.updateCustomType(parsed as ScoreConfigInput)
        ),
    },
    {
      name: "delete_custom_type",
      description: "Delete a custom type for a country. DELETE /v1/config.",
      method: "DELETE",
      path: "/v1/config",
      operationId: "DeleteCustomType",
      inputSchema: z
        .object({
          type: z.string().min(1).describe("Name of the custom type to delete"),
          country: z
            .enum(["BR", "CL", "CO", "CR", "EC", "MX", "PE", "ALL"])
            .optional()
            .describe("Country where the custom type is valid"),
        })
        .strict(),
      handler: (input) =>
        run(
          z
            .object({
              type: z.string().min(1),
              country: z.enum(["BR", "CL", "CO", "CR", "EC", "MX", "PE", "ALL"]).optional(),
            })
            .strict(),
          input,
          (parsed) => client.deleteCustomType(parsed)
        ),
    },
    {
      name: "list_continuous_checks",
      description: "List every continuous check of the account. GET /v1/continuous-checks.",
      method: "GET",
      path: "/v1/continuous-checks",
      operationId: "ListContinuousChecks",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listContinuousChecks()),
    },
    {
      name: "create_continuous_check",
      description:
        "Create a continuous check that reruns a background check on a schedule. POST /v1/continuous-checks.",
      method: "POST",
      path: "/v1/continuous-checks",
      operationId: "createContinuousCheck",
      inputSchema: continuousCheckSchema,
      handler: (input) =>
        run(continuousCheckSchema, input, (parsed) => client.createContinuousCheck(parsed)),
    },
    {
      name: "get_continuous_check",
      description: "Fetch one continuous check by ID. GET /v1/continuous-checks/{continuous_check_id}.",
      method: "GET",
      path: "/v1/continuous-checks/{continuous_check_id}",
      operationId: "GetContinuousCheck",
      inputSchema: z.object({ continuous_check_id: continuousCheckId }).strict(),
      handler: (input) =>
        run(z.object({ continuous_check_id: continuousCheckId }).strict(), input, (parsed) =>
          client.getContinuousCheck(parsed.continuous_check_id)
        ),
    },
    {
      name: "update_continuous_check",
      description:
        "Enable, disable or reschedule a continuous check. PUT /v1/continuous-checks/{continuous_check_id}.",
      method: "PUT",
      path: "/v1/continuous-checks/{continuous_check_id}",
      operationId: "UpdateContinuousCheck",
      inputSchema: continuousCheckUpdateSchema,
      handler: (input) =>
        run(continuousCheckUpdateSchema, input, (parsed) =>
          client.updateContinuousCheck(parsed.continuous_check_id, {
            status: parsed.status,
            frequency: parsed.frequency,
          })
        ),
    },
    {
      name: "get_continuous_check_history",
      description:
        "List the historical runs of a continuous check. GET /v1/continuous-checks/{continuous_check_id}/history.",
      method: "GET",
      path: "/v1/continuous-checks/{continuous_check_id}/history",
      operationId: "getContinuousCheckHistory",
      inputSchema: z.object({ continuous_check_id: continuousCheckId }).strict(),
      handler: (input) =>
        run(z.object({ continuous_check_id: continuousCheckId }).strict(), input, (parsed) =>
          client.getContinuousCheckHistory(parsed.continuous_check_id)
        ),
    },
    {
      name: "list_hooks",
      description: "List the configured hooks of the account. GET /v1/hooks.",
      method: "GET",
      path: "/v1/hooks",
      operationId: "listHook",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, () => client.listHooks()),
    },
    {
      name: "create_hook",
      description:
        "Create a hook notifying a web endpoint or an e-mail on platform events. POST /v1/hooks.",
      method: "POST",
      path: "/v1/hooks",
      operationId: "createHook",
      inputSchema: hookSchema,
      handler: (input) => run(hookSchema, input, (parsed) => client.createHook(parsed)),
    },
    {
      name: "update_hook",
      description: "Update an existing hook. PUT /v1/hooks/{hook_id}.",
      method: "PUT",
      path: "/v1/hooks/{hook_id}",
      operationId: "updateHook",
      inputSchema: updateHookSchema,
      handler: (input) =>
        run(updateHookSchema, input, ({ hook_id, ...body }) => client.updateHook(hook_id, body)),
    },
    {
      name: "delete_hook",
      description: "Delete a hook by ID. DELETE /v1/hooks/{hook_id}.",
      method: "DELETE",
      path: "/v1/hooks/{hook_id}",
      operationId: "deletHook",
      inputSchema: z.object({ hook_id: hookId }).strict(),
      handler: (input) =>
        run(z.object({ hook_id: hookId }).strict(), input, (parsed) =>
          client.deleteHook(parsed.hook_id)
        ),
    },
    {
      name: "list_reports",
      description: "List the reports of the account. GET /v1/reports.",
      method: "GET",
      path: "/v1/reports",
      operationId: "listReports",
      inputSchema: z
        .object({
          start_key: startKey,
          username: z.string().optional().describe("Filter reports by creator username"),
        })
        .strict(),
      handler: (input) =>
        run(
          z.object({ start_key: startKey, username: z.string().optional() }).strict(),
          input,
          (parsed) => client.listReports(parsed)
        ),
    },
    {
      name: "create_report",
      description: "Create a report grouping multiple checks. POST /v1/reports.",
      method: "POST",
      path: "/v1/reports",
      operationId: "createReport",
      inputSchema: reportSchema,
      handler: (input) => run(reportSchema, input, (parsed) => client.createReport(parsed)),
    },
    {
      name: "get_report",
      description: "Fetch a report by ID. GET /v1/reports/{report_id}.",
      method: "GET",
      path: "/v1/reports/{report_id}",
      operationId: "getReport",
      inputSchema: z.object({ report_id: reportId }).strict(),
      handler: (input) =>
        run(z.object({ report_id: reportId }).strict(), input, (parsed) =>
          client.getReport(parsed.report_id)
        ),
    },
    {
      name: "batch_upload",
      description:
        "Upload Excel or CSV files with a batch of checks into a report. POST /v1/reports/{report_id}/upload.",
      method: "POST",
      path: "/v1/reports/{report_id}/upload",
      operationId: "batchUpload",
      inputSchema: batchUploadSchema,
      handler: (input) =>
        run(batchUploadSchema, input, (parsed) => {
          const data = new FormData();
          for (const file of parsed.files) {
            data.append("file", new Blob([file.content]), file.name);
          }
          return client.batchUpload(parsed.report_id, data);
        }),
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
