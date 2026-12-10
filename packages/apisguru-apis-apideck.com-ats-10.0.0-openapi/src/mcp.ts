import { z } from "zod";
import {
  ApideckAtsClient,
  type Applicant,
  type Application,
  type ClientOptions,
  type Job,
  type UnifiedEnvelope,
} from "./client.js";

const idParam = z.string().min(1).describe("ID of the ATS record you are acting upon.");
const rawParam = z.boolean().optional().describe("Include the raw downstream response. Mostly for debugging.");
const fieldsParam = z
  .string()
  .min(1)
  .optional()
  .describe("Comma-separated response fields to include, e.g. id,updated_at or name,addresses.city.");
const cursorParam = z
  .string()
  .min(1)
  .optional()
  .describe("Cursor from meta.cursors of a previous response to page through results.");
const limitParam = z
  .number()
  .int()
  .min(1)
  .max(200)
  .optional()
  .describe("Number of results to return. Minimum 1, maximum 200, default 20.");
const passThroughParam = z
  .record(z.string())
  .optional()
  .describe("Unmapped key/value pairs forwarded to the downstream connector as query parameters.");

const emailSchema = z
  .object({
    id: z.string().optional(),
    email: z.string().min(1),
    type: z.enum(["primary", "secondary", "work", "personal", "billing", "other"]).optional(),
  })
  .strict();

const phoneSchema = z
  .object({
    id: z.string().optional(),
    country_code: z.string().optional(),
    area_code: z.string().optional(),
    number: z.string().min(1),
    extension: z.string().optional(),
    type: z.string().optional(),
  })
  .strict();

const addressSchema = z
  .object({
    id: z.string().optional(),
    type: z.string().optional(),
    string: z.string().optional(),
    name: z.string().optional(),
    line1: z.string().optional(),
    line2: z.string().optional(),
    city: z.string().optional(),
    state: z.string().optional(),
    postal_code: z.string().optional(),
    country: z.string().optional(),
  })
  .strict();

export const ApplicantInput = z
  .object({
    name: z.string().min(1).describe("The name of the applicant."),
    first_name: z.string().optional(),
    last_name: z.string().optional(),
    middle_name: z.string().optional(),
    initials: z.string().optional(),
    birthday: z.string().optional().describe("Date of birth in YYYY-MM-DD format."),
    headline: z.string().optional(),
    title: z.string().optional(),
    position_id: z.string().optional().describe("The position the applicant applied for."),
    stage_id: z.string().optional(),
    recruiter_id: z.string().optional(),
    coordinator_id: z.string().optional(),
    emails: z.array(emailSchema).optional(),
    phone_numbers: z.array(phoneSchema).optional(),
    addresses: z.array(addressSchema).optional(),
    tags: z.array(z.string()).optional(),
    archived: z.boolean().optional(),
    confidential: z.boolean().optional(),
    anonymized: z.boolean().optional(),
    owner_id: z.string().optional(),
    record_url: z.string().optional(),
  })
  .strict();

export const ApplicationInput = z
  .object({
    applicant_id: z.string().min(1).describe("ID of the applicant the application belongs to."),
    job_id: z.string().min(1).describe("ID of the job the application belongs to."),
    status: z.enum(["open", "rejected", "hired", "converted", "other"]).optional(),
    stage: z
      .object({ id: z.string().optional(), name: z.string().optional() })
      .strict()
      .optional()
      .describe("Stage the candidate should be in. Defaults to the job's default stage."),
  })
  .strict();

export type ApplicantInput = z.infer<typeof ApplicantInput>;
export type ApplicationInput = z.infer<typeof ApplicationInput>;

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: TInput) => Promise<UnifiedEnvelope<unknown>>;
}

function tool<TInput>(
  options: ClientOptions,
  config: Omit<McpTool<TInput>, "handler">,
  invoke: (client: ApideckAtsClient, input: TInput) => Promise<UnifiedEnvelope<unknown>>
): McpTool<TInput> {
  return {
    ...config,
    handler: async (input: TInput): Promise<UnifiedEnvelope<unknown>> => {
      const parsed = config.inputSchema.parse(input);
      return invoke(new ApideckAtsClient(options), parsed);
    },
  };
}

function eraseInputType<TInput>(entry: McpTool<TInput>): McpTool<unknown> {
  return {
    name: entry.name,
    description: entry.description,
    method: entry.method,
    path: entry.path,
    operationId: entry.operationId,
    inputSchema: entry.inputSchema as z.ZodType<unknown>,
    handler: async (input: unknown): Promise<UnifiedEnvelope<unknown>> =>
      entry.handler(entry.inputSchema.parse(input)),
  };
}

const listShape = {
  raw: rawParam,
  cursor: cursorParam,
  limit: limitParam,
  fields: fieldsParam,
  passThrough: passThroughParam,
};

export const ApplicantsAllInput = z.object({ ...listShape, jobId: z.string().optional() }).strict();
export const ApplicantsAddInput = z.object({ raw: rawParam, applicant: ApplicantInput }).strict();
export const ApplicantsOneInput = z.object({ id: idParam, raw: rawParam, fields: fieldsParam }).strict();
export const ApplicantsUpdateInput = z
  .object({ id: idParam, raw: rawParam, applicant: ApplicantInput })
  .strict();
export const ApplicantsDeleteInput = z.object({ id: idParam, raw: rawParam }).strict();

export const ApplicationsAllInput = z.object(listShape).strict();
export const ApplicationsAddInput = z.object({ raw: rawParam, application: ApplicationInput }).strict();
export const ApplicationsOneInput = z.object({ id: idParam, raw: rawParam }).strict();
export const ApplicationsUpdateInput = z
  .object({ id: idParam, raw: rawParam, application: ApplicationInput })
  .strict();
export const ApplicationsDeleteInput = z.object({ id: idParam, raw: rawParam }).strict();

export const JobsAllInput = z.object(listShape).strict();
export const JobsOneInput = z.object({ id: idParam, raw: rawParam, fields: fieldsParam }).strict();

function createTools(options: ClientOptions): McpTool<unknown>[] {
  return [
    eraseInputType(
      tool<z.infer<typeof ApplicantsAllInput>>(
        options,
        {
          name: "ats_applicants_all",
          description: "List applicants from the connected ATS, with cursor pagination and job filtering.",
          method: "GET",
          path: "/ats/applicants",
          operationId: "applicantsAll",
          inputSchema: ApplicantsAllInput,
        },
        (client, input) =>
          client.applicantsAll({
            raw: input.raw,
            cursor: input.cursor,
            limit: input.limit,
            fields: input.fields,
            passThrough: input.passThrough,
            filter: input.jobId ? { job_id: input.jobId } : undefined,
          })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicantsAddInput>>(
        options,
        {
          name: "ats_applicants_add",
          description: "Create a new applicant record in the connected ATS.",
          method: "POST",
          path: "/ats/applicants",
          operationId: "applicantsAdd",
          inputSchema: ApplicantsAddInput,
        },
        (client, input) => client.applicantsAdd({ raw: input.raw, body: input.applicant as Applicant })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicantsOneInput>>(
        options,
        {
          name: "ats_applicants_one",
          description: "Get a single applicant by ID.",
          method: "GET",
          path: "/ats/applicants/{id}",
          operationId: "applicantsOne",
          inputSchema: ApplicantsOneInput,
        },
        (client, input) => client.applicantsOne({ id: input.id, raw: input.raw, fields: input.fields })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicantsUpdateInput>>(
        options,
        {
          name: "ats_applicants_update",
          description: "Update an existing applicant by ID.",
          method: "PATCH",
          path: "/ats/applicants/{id}",
          operationId: "applicantsUpdate",
          inputSchema: ApplicantsUpdateInput,
        },
        (client, input) =>
          client.applicantsUpdate({ id: input.id, raw: input.raw, body: input.applicant as Applicant })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicantsDeleteInput>>(
        options,
        {
          name: "ats_applicants_delete",
          description: "Delete an applicant by ID.",
          method: "DELETE",
          path: "/ats/applicants/{id}",
          operationId: "applicantsDelete",
          inputSchema: ApplicantsDeleteInput,
        },
        (client, input) => client.applicantsDelete({ id: input.id, raw: input.raw })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicationsAllInput>>(
        options,
        {
          name: "ats_applications_all",
          description: "List applications from the connected ATS with cursor pagination.",
          method: "GET",
          path: "/ats/applications",
          operationId: "applicationsAll",
          inputSchema: ApplicationsAllInput,
        },
        (client, input) =>
          client.applicationsAll({
            raw: input.raw,
            cursor: input.cursor,
            limit: input.limit,
            fields: input.fields,
            passThrough: input.passThrough,
          })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicationsAddInput>>(
        options,
        {
          name: "ats_applications_add",
          description: "Create a new application linking an applicant to a job.",
          method: "POST",
          path: "/ats/applications",
          operationId: "applicationsAdd",
          inputSchema: ApplicationsAddInput,
        },
        (client, input) =>
          client.applicationsAdd({ raw: input.raw, body: input.application as Application })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicationsOneInput>>(
        options,
        {
          name: "ats_applications_one",
          description: "Get a single application by ID.",
          method: "GET",
          path: "/ats/applications/{id}",
          operationId: "applicationsOne",
          inputSchema: ApplicationsOneInput,
        },
        (client, input) => client.applicationsOne({ id: input.id, raw: input.raw })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicationsUpdateInput>>(
        options,
        {
          name: "ats_applications_update",
          description: "Update an existing application by ID.",
          method: "PATCH",
          path: "/ats/applications/{id}",
          operationId: "applicationsUpdate",
          inputSchema: ApplicationsUpdateInput,
        },
        (client, input) =>
          client.applicationsUpdate({ id: input.id, raw: input.raw, body: input.application as Application })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof ApplicationsDeleteInput>>(
        options,
        {
          name: "ats_applications_delete",
          description: "Delete an application by ID.",
          method: "DELETE",
          path: "/ats/applications/{id}",
          operationId: "applicationsDelete",
          inputSchema: ApplicationsDeleteInput,
        },
        (client, input) => client.applicationsDelete({ id: input.id, raw: input.raw })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof JobsAllInput>>(
        options,
        {
          name: "ats_jobs_all",
          description: "List jobs from the connected ATS with cursor pagination.",
          method: "GET",
          path: "/ats/jobs",
          operationId: "jobsAll",
          inputSchema: JobsAllInput,
        },
        (client, input) =>
          client.jobsAll({
            raw: input.raw,
            cursor: input.cursor,
            limit: input.limit,
            fields: input.fields,
            passThrough: input.passThrough,
          })
      )
    ),
    eraseInputType(
      tool<z.infer<typeof JobsOneInput>>(
        options,
        {
          name: "ats_jobs_one",
          description: "Get a single job by ID.",
          method: "GET",
          path: "/ats/jobs/{id}",
          operationId: "jobsOne",
          inputSchema: JobsOneInput,
        },
        (client, input) => client.jobsOne({ id: input.id, raw: input.raw, fields: input.fields })
      )
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown>[] = createTools({});

export function createMcpTools(options: ClientOptions): McpTool<unknown>[] {
  return createTools(options);
}

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((entry) => entry.name === name);
}

export type { Job };
