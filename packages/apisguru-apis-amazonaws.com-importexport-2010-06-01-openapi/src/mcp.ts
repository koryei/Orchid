/**
 * Semantic MCP server for the AWS Import/Export API (2010-06-01).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  ImportExportClient,
  type CancelJobOutput,
  type CreateJobOutput,
  type GetShippingLabelOutput,
  type GetStatusOutput,
  type JsonObject,
  type ListJobsOutput,
  type UpdateJobOutput,
} from "./client";

const authShape = {
  AWSAccessKeyId: z.string().min(16).max(32).optional().describe("AWS access key ID used to sign the request."),
  SignatureMethod: z.string().min(1).optional().describe("Signing algorithm, e.g. HmacSHA256."),
  SignatureVersion: z.string().min(1).optional().describe("Signature version, e.g. 2."),
  Timestamp: z
    .string()
    .datetime({ offset: true })
    .optional()
    .describe("ISO-8601 request timestamp used by the signature."),
  Signature: z.string().min(1).optional().describe("Precomputed request signature."),
  APIVersion: z.string().optional().describe("Version of the client tool."),
};

const jobIdSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("Unique identifier which refers to a particular job.");

const jobTypeSchema = z.enum(["Import", "Export"]).describe("Whether the job is an import or an export.");

const manifestSchema = z.string().min(1).describe("UTF-8 encoded text of the manifest file.");

const validateOnlySchema = z
  .boolean()
  .describe("Validate the manifest and parameters without creating a job.");

const cancelJobInput = z.object({ JobId: jobIdSchema, ...authShape });
const createJobInput = z.object({
  JobType: jobTypeSchema,
  Manifest: manifestSchema,
  ManifestAddendum: z.string().optional().describe("For internal use only."),
  ValidateOnly: validateOnlySchema,
  ...authShape,
});
const getShippingLabelInput = z.object({
  jobIds: z.array(jobIdSchema).min(1).describe("Jobs to generate a shipping label for."),
  name: z.string().optional().describe("Name of the person responsible for shipping."),
  company: z.string().optional().describe("Company that ships the package."),
  phoneNumber: z.string().optional().describe("Phone number of the shipping contact."),
  country: z.string().optional().describe("Country of the return address."),
  stateOrProvince: z.string().optional().describe("State or province of the return address."),
  city: z.string().optional().describe("City of the return address."),
  postalCode: z.string().optional().describe("Postal code of the return address."),
  street1: z.string().optional().describe("First line of the return address street."),
  street2: z.string().optional().describe("Second line of the return address street."),
  street3: z.string().optional().describe("Third line of the return address street."),
  ...authShape,
});
const getStatusInput = z.object({ JobId: jobIdSchema, ...authShape });
const listJobsInput = z.object({
  MaxJobs: z.number().int().min(1).optional().describe("Maximum number of jobs returned."),
  Marker: z.string().optional().describe("JOBID to start listing after."),
  ...authShape,
});
const updateJobInput = z.object({
  JobId: jobIdSchema,
  Manifest: manifestSchema,
  JobType: jobTypeSchema,
  ValidateOnly: validateOnlySchema,
  ...authShape,
});

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: ImportExportClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: ImportExportClient) => Promise<unknown>;
}

let sharedClient: ImportExportClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): ImportExportClient {
  if (sharedClient === null) {
    sharedClient = new ImportExportClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: ImportExportClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CancelJob",
    description:
      "Cancels a specified job over POST. Only the job owner can cancel it; fails once the job started or completed.",
    method: "POST",
    path: "/#Operation=CancelJob&Action=CancelJob",
    inputSchema: cancelJobInput,
    handler: (input, client): Promise<CancelJobOutput> => client.cancelJob(input),
  }),
  defineTool({
    name: "CancelJobQuery",
    description:
      "Cancels a specified job over GET with all parameters in the query string. Only the job owner can cancel it.",
    method: "GET",
    path: "/#Operation=CancelJob&Action=CancelJob",
    inputSchema: cancelJobInput,
    handler: (input, client): Promise<CancelJobOutput> => client.cancelJobQuery(input),
  }),
  defineTool({
    name: "CreateJob",
    description:
      "Initiates scheduling of a data upload or download over POST from a manifest describing the transfer.",
    method: "POST",
    path: "/#Operation=CreateJob&Action=CreateJob",
    inputSchema: createJobInput,
    handler: (input, client): Promise<CreateJobOutput> => client.createJob(input),
  }),
  defineTool({
    name: "CreateJobQuery",
    description:
      "Initiates scheduling of a data upload or download over GET from a manifest describing the transfer.",
    method: "GET",
    path: "/#Operation=CreateJob&Action=CreateJob",
    inputSchema: createJobInput,
    handler: (input, client): Promise<CreateJobOutput> => client.createJobQuery(input),
  }),
  defineTool({
    name: "GetShippingLabel",
    description:
      "Generates a pre-paid UPS shipping label over POST for returning your storage device to AWS.",
    method: "POST",
    path: "/#Operation=GetShippingLabel&Action=GetShippingLabel",
    inputSchema: getShippingLabelInput,
    handler: (input, client): Promise<GetShippingLabelOutput> => client.getShippingLabel(input),
  }),
  defineTool({
    name: "GetShippingLabelQuery",
    description:
      "Generates a pre-paid UPS shipping label over GET for returning your storage device to AWS.",
    method: "GET",
    path: "/#Operation=GetShippingLabel&Action=GetShippingLabel",
    inputSchema: getShippingLabelInput,
    handler: (input, client): Promise<GetShippingLabelOutput> => client.getShippingLabelQuery(input),
  }),
  defineTool({
    name: "GetStatus",
    description:
      "Returns information about a job over POST: pipeline location, result status and signature. Only your own jobs.",
    method: "POST",
    path: "/#Operation=GetStatus&Action=GetStatus",
    inputSchema: getStatusInput,
    handler: (input, client): Promise<GetStatusOutput> => client.getStatus(input),
  }),
  defineTool({
    name: "GetStatusQuery",
    description:
      "Returns information about a job over GET: pipeline location, result status and signature. Only your own jobs.",
    method: "GET",
    path: "/#Operation=GetStatus&Action=GetStatus",
    inputSchema: getStatusInput,
    handler: (input, client): Promise<GetStatusOutput> => client.getStatusQuery(input),
  }),
  defineTool({
    name: "ListJobs",
    description: "Returns the requester's jobs over POST in reverse chronological order, with pagination.",
    method: "POST",
    path: "/#Operation=ListJobs&Action=ListJobs",
    inputSchema: listJobsInput,
    handler: (input, client): Promise<ListJobsOutput> => client.listJobs(input),
  }),
  defineTool({
    name: "ListJobsQuery",
    description: "Returns the requester's jobs over GET in reverse chronological order, with pagination.",
    method: "GET",
    path: "/#Operation=ListJobs&Action=ListJobs",
    inputSchema: listJobsInput,
    handler: (input, client): Promise<ListJobsOutput> => client.listJobsQuery(input),
  }),
  defineTool({
    name: "UpdateJob",
    description:
      "Replaces an existing job's manifest over POST before the transfer starts. Only jobs you own can be updated.",
    method: "POST",
    path: "/#Operation=UpdateJob&Action=UpdateJob",
    inputSchema: updateJobInput,
    handler: (input, client): Promise<UpdateJobOutput> => client.updateJob(input),
  }),
  defineTool({
    name: "UpdateJobQuery",
    description:
      "Replaces an existing job's manifest over GET before the transfer starts. Only jobs you own can be updated.",
    method: "GET",
    path: "/#Operation=UpdateJob&Action=UpdateJob",
    inputSchema: updateJobInput,
    handler: (input, client): Promise<UpdateJobOutput> => client.updateJobQuery(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: ImportExportClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
