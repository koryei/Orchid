/**
 * Semantic MCP server for the BigQuery Reservation API (v1beta1).
 *
 * Every OpenAPI operation is exposed as a single MCP tool with a strict Zod
 * input schema and an executable handler wired to {@link BigQueryReservationClient}.
 */
import { z } from "zod";
import {
  BigQueryReservationClient,
  type Assignment,
  type CapacityCommitment,
  type ClientConfig,
  type CommonQuery,
  type Reservation,
} from "./client.js";

const commonShape = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback name."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key for the project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Arbitrary string used for quota purposes."),
  upload_protocol: z.string().optional().describe("Upload protocol (e.g. 'raw', 'multipart')."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

const resourceName = z
  .string()
  .min(1)
  .describe("Required. Fully qualified resource name, e.g. 'projects/p/locations/US/reservations/r1/assignments/123'.");
const parentName = z
  .string()
  .min(1)
  .describe("Required. Parent resource name, e.g. 'projects/p/locations/US/reservations/r1'.");

const assignmentSchema = z
  .object({
    assignee: z.string().optional().describe("The resource which will use the reservation, e.g. 'projects/myproject'."),
    jobType: z
      .enum(["JOB_TYPE_UNSPECIFIED", "PIPELINE", "QUERY", "ML_EXTERNAL"])
      .optional()
      .describe("Which type of jobs will use the reservation."),
    name: z.string().optional().describe("Output only. Name of the resource."),
    state: z.enum(["STATE_UNSPECIFIED", "PENDING", "ACTIVE"]).optional().describe("Output only. State of the assignment."),
  })
  .strict();

const capacityCommitmentSchema = z
  .object({
    commitmentEndTime: z.string().optional().describe("Output only. End of the current commitment period."),
    commitmentStartTime: z.string().optional().describe("Output only. Start of the current commitment period."),
    multiRegionAuxiliary: z.boolean().optional().describe("Place the commitment in the secondary multi-region."),
    name: z.string().optional().describe("Output only. Resource name of the capacity commitment."),
    plan: z
      .enum(["COMMITMENT_PLAN_UNSPECIFIED", "FLEX", "TRIAL", "MONTHLY", "ANNUAL"])
      .optional()
      .describe("Capacity commitment plan."),
    renewalPlan: z
      .enum(["COMMITMENT_PLAN_UNSPECIFIED", "FLEX", "TRIAL", "MONTHLY", "ANNUAL"])
      .optional()
      .describe("Plan applied after commitment_end_time passes."),
    slotCount: z.string().optional().describe("Number of slots in this commitment (int64 as string)."),
    state: z
      .enum(["STATE_UNSPECIFIED", "PENDING", "ACTIVE", "FAILED"])
      .optional()
      .describe("Output only. State of the commitment."),
  })
  .strict();

const reservationSchema = z
  .object({
    concurrency: z.string().optional().describe("Job concurrency target (int64 as string)."),
    creationTime: z.string().optional().describe("Output only. Creation time of the reservation."),
    ignoreIdleSlots: z.boolean().optional().describe("Whether idle slots from sibling reservations are ignored."),
    multiRegionAuxiliary: z.boolean().optional().describe("Place the reservation in the secondary multi-region."),
    name: z.string().optional().describe("Resource name of the reservation."),
    slotCapacity: z.string().optional().describe("Minimum slots available to this reservation (int64 as string)."),
    updateTime: z.string().optional().describe("Output only. Last update time of the reservation."),
  })
  .strict();

/** Runtime context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: BigQueryReservationClient;
}

/** Erased, registry-friendly shape of a single MCP tool. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, context: McpToolContext) => Promise<unknown>;
}

interface ToolDefinition<TInput, TOutput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput, z.ZodTypeDef, unknown>;
  readonly handler: (input: TInput, context: McpToolContext) => Promise<TOutput>;
}

function defineTool<TInput, TOutput>(definition: ToolDefinition<TInput, TOutput>): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: definition.method,
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input, context) => {
      const parsed = definition.inputSchema.parse(input);
      return definition.handler(parsed, context);
    },
  };
}

/** Projects the shared Google API query parameters out of a parsed tool input. */
function commonQuery(input: CommonQuery): CommonQuery {
  return {
    "$.xgafv": input["$.xgafv"],
    access_token: input.access_token,
    alt: input.alt,
    callback: input.callback,
    fields: input.fields,
    key: input.key,
    oauth_token: input.oauth_token,
    prettyPrint: input.prettyPrint,
    quotaUser: input.quotaUser,
    upload_protocol: input.upload_protocol,
    uploadType: input.uploadType,
  };
}

const deleteAssignmentSchema = z
  .object({
    name: resourceName,
    force: z.boolean().optional().describe("Force delete commitments even if assignments exist."),
    ...commonShape,
  })
  .strict();

const getReservationSchema = z.object({ name: resourceName, ...commonShape }).strict();

const patchAssignmentSchema = z
  .object({
    name: resourceName,
    updateMask: z.string().optional().describe("Standard field mask for the set of fields to update."),
    assignment: assignmentSchema.describe("The assignment fields to apply."),
    ...commonShape,
  })
  .strict();

const moveAssignmentSchema = z
  .object({
    name: resourceName,
    destinationId: z.string().min(1).describe("The new reservation ID, e.g. 'projects/p/locations/US/reservations/r2'."),
    ...commonShape,
  })
  .strict();

const splitCapacityCommitmentSchema = z
  .object({
    name: resourceName,
    slotCount: z.string().optional().describe("Number of slots in the capacity commitment after the split."),
    ...commonShape,
  })
  .strict();

const listPageSchema = z
  .object({
    parent: parentName,
    pageSize: z.number().int().positive().optional().describe("Maximum number of items to return."),
    pageToken: z.string().optional().describe("Next page token from a previous List request."),
    ...commonShape,
  })
  .strict();

const createAssignmentSchema = z
  .object({
    parent: parentName,
    assignmentId: z
      .string()
      .regex(/^[a-z0-9-]*$/)
      .max(64)
      .optional()
      .describe("Optional assignment ID; generated automatically when empty."),
    assignment: assignmentSchema.describe("The assignment to create."),
    ...commonShape,
  })
  .strict();

const createCapacityCommitmentSchema = z
  .object({
    parent: parentName,
    capacityCommitmentId: z
      .string()
      .regex(/^[a-z0-9-]*$/)
      .max(64)
      .optional()
      .describe("Optional capacity commitment ID; generated automatically when empty."),
    enforceSingleAdminProjectPerOrg: z
      .boolean()
      .optional()
      .describe("Fail if another project in the organization has a capacity commitment."),
    capacityCommitment: capacityCommitmentSchema.describe("The capacity commitment to create."),
    ...commonShape,
  })
  .strict();

const mergeCapacityCommitmentsSchema = z
  .object({
    parent: parentName,
    capacityCommitmentIds: z
      .array(z.string().min(1))
      .optional()
      .describe("IDs of capacity commitments to merge, e.g. ['abc', 'def']."),
    ...commonShape,
  })
  .strict();

const listReservationsSchema = z
  .object({
    parent: parentName,
    filter: z.string().optional().describe("Filter reservations by name, capacity, etc."),
    pageSize: z.number().int().positive().optional().describe("Maximum number of items to return."),
    pageToken: z.string().optional().describe("Next page token from a previous List request."),
    ...commonShape,
  })
  .strict();

const createReservationSchema = z
  .object({
    parent: parentName,
    reservationId: z
      .string()
      .regex(/^[a-z][a-z0-9-]*$/)
      .max(64)
      .optional()
      .describe("The reservation ID; lower case alphanumeric characters or dashes."),
    reservation: reservationSchema.describe("The reservation to create."),
    ...commonShape,
  })
  .strict();

const searchAssignmentsSchema = z
  .object({
    parent: parentName,
    pageSize: z.number().int().positive().optional().describe("Maximum number of items to return."),
    pageToken: z.string().optional().describe("Next page token from a previous List request."),
    query: z.string().optional().describe("Resource name as assignee, e.g. 'assignee=projects/myproject'."),
    ...commonShape,
  })
  .strict();

type DeleteAssignmentInput = z.infer<typeof deleteAssignmentSchema>;
type GetReservationInput = z.infer<typeof getReservationSchema>;
type PatchAssignmentInput = z.infer<typeof patchAssignmentSchema>;
type MoveAssignmentInput = z.infer<typeof moveAssignmentSchema>;
type SplitCapacityCommitmentInput = z.infer<typeof splitCapacityCommitmentSchema>;
type ListPageInput = z.infer<typeof listPageSchema>;
type CreateAssignmentInput = z.infer<typeof createAssignmentSchema>;
type CreateCapacityCommitmentInput = z.infer<typeof createCapacityCommitmentSchema>;
type MergeCapacityCommitmentsInput = z.infer<typeof mergeCapacityCommitmentsSchema>;
type ListReservationsInput = z.infer<typeof listReservationsSchema>;
type CreateReservationInput = z.infer<typeof createReservationSchema>;
type SearchAssignmentsInput = z.infer<typeof searchAssignmentsSchema>;

export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "bigqueryreservation_assignments_delete",
    description: "Deletes an assignment. No expansion will happen.",
    method: "DELETE",
    path: "/v1beta1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.delete",
    inputSchema: deleteAssignmentSchema,
    handler: (input: DeleteAssignmentInput, { client }) =>
      client.deleteAssignment(input.name, { ...commonQuery(input), force: input.force }),
  }),
  defineTool({
    name: "bigqueryreservation_reservations_get",
    description: "Returns information about the reservation.",
    method: "GET",
    path: "/v1beta1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.get",
    inputSchema: getReservationSchema,
    handler: (input: GetReservationInput, { client }) => client.getReservation(input.name, commonQuery(input)),
  }),
  defineTool({
    name: "bigqueryreservation_assignments_patch",
    description: "Updates an existing assignment. Only the priority field can be updated.",
    method: "PATCH",
    path: "/v1beta1/{name}",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.patch",
    inputSchema: patchAssignmentSchema,
    handler: (input: PatchAssignmentInput, { client }) =>
      client.patchAssignment(input.name, input.assignment as Assignment, {
        ...commonQuery(input),
        updateMask: input.updateMask,
      }),
  }),
  defineTool({
    name: "bigqueryreservation_assignments_move",
    description: "Moves an assignment under a new reservation transactionally.",
    method: "POST",
    path: "/v1beta1/{name}:move",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.move",
    inputSchema: moveAssignmentSchema,
    handler: (input: MoveAssignmentInput, { client }) =>
      client.moveAssignment(input.name, { destinationId: input.destinationId }, commonQuery(input)),
  }),
  defineTool({
    name: "bigqueryreservation_capacityCommitments_split",
    description: "Splits a capacity commitment into two commitments of the same plan.",
    method: "POST",
    path: "/v1beta1/{name}:split",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.split",
    inputSchema: splitCapacityCommitmentSchema,
    handler: (input: SplitCapacityCommitmentInput, { client }) =>
      client.splitCapacityCommitment(input.name, { slotCount: input.slotCount }, commonQuery(input)),
  }),
  defineTool({
    name: "bigqueryreservation_assignments_list",
    description: "Lists assignments under a reservation.",
    method: "GET",
    path: "/v1beta1/{parent}/assignments",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.list",
    inputSchema: listPageSchema,
    handler: (input: ListPageInput, { client }) =>
      client.listAssignments(input.parent, {
        ...commonQuery(input),
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "bigqueryreservation_assignments_create",
    description: "Creates an assignment allowing a project to use slots from a reservation.",
    method: "POST",
    path: "/v1beta1/{parent}/assignments",
    operationId: "bigqueryreservation.projects.locations.reservations.assignments.create",
    inputSchema: createAssignmentSchema,
    handler: (input: CreateAssignmentInput, { client }) =>
      client.createAssignment(input.parent, input.assignment as Assignment, {
        ...commonQuery(input),
        assignmentId: input.assignmentId,
      }),
  }),
  defineTool({
    name: "bigqueryreservation_capacityCommitments_list",
    description: "Lists all capacity commitments for the admin project.",
    method: "GET",
    path: "/v1beta1/{parent}/capacityCommitments",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.list",
    inputSchema: listPageSchema,
    handler: (input: ListPageInput, { client }) =>
      client.listCapacityCommitments(input.parent, {
        ...commonQuery(input),
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "bigqueryreservation_capacityCommitments_create",
    description: "Creates a new capacity commitment resource.",
    method: "POST",
    path: "/v1beta1/{parent}/capacityCommitments",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.create",
    inputSchema: createCapacityCommitmentSchema,
    handler: (input: CreateCapacityCommitmentInput, { client }) =>
      client.createCapacityCommitment(input.parent, input.capacityCommitment as CapacityCommitment, {
        ...commonQuery(input),
        capacityCommitmentId: input.capacityCommitmentId,
        enforceSingleAdminProjectPerOrg: input.enforceSingleAdminProjectPerOrg,
      }),
  }),
  defineTool({
    name: "bigqueryreservation_capacityCommitments_merge",
    description: "Merges capacity commitments of the same plan into a single commitment.",
    method: "POST",
    path: "/v1beta1/{parent}/capacityCommitments:merge",
    operationId: "bigqueryreservation.projects.locations.capacityCommitments.merge",
    inputSchema: mergeCapacityCommitmentsSchema,
    handler: (input: MergeCapacityCommitmentsInput, { client }) =>
      client.mergeCapacityCommitments(
        input.parent,
        { capacityCommitmentIds: input.capacityCommitmentIds },
        commonQuery(input)
      ),
  }),
  defineTool({
    name: "bigqueryreservation_reservations_list",
    description: "Lists all reservations for the project in the specified location.",
    method: "GET",
    path: "/v1beta1/{parent}/reservations",
    operationId: "bigqueryreservation.projects.locations.reservations.list",
    inputSchema: listReservationsSchema,
    handler: (input: ListReservationsInput, { client }) =>
      client.listReservations(input.parent, {
        ...commonQuery(input),
        filter: input.filter,
        pageSize: input.pageSize,
        pageToken: input.pageToken,
      }),
  }),
  defineTool({
    name: "bigqueryreservation_reservations_create",
    description: "Creates a new reservation resource.",
    method: "POST",
    path: "/v1beta1/{parent}/reservations",
    operationId: "bigqueryreservation.projects.locations.reservations.create",
    inputSchema: createReservationSchema,
    handler: (input: CreateReservationInput, { client }) =>
      client.createReservation(input.parent, input.reservation as Reservation, {
        ...commonQuery(input),
        reservationId: input.reservationId,
      }),
  }),
  defineTool({
    name: "bigqueryreservation_locations_searchAssignments",
    description: "Looks up assignments for a specified resource for a particular region.",
    method: "GET",
    path: "/v1beta1/{parent}:searchAssignments",
    operationId: "bigqueryreservation.projects.locations.searchAssignments",
    inputSchema: searchAssignmentsSchema,
    handler: (input: SearchAssignmentsInput, { client }) =>
      client.searchAssignments(input.parent, {
        ...commonQuery(input),
        pageSize: input.pageSize,
        pageToken: input.pageToken,
        query: input.query,
      }),
  }),
];

export function createToolContext(config: ClientConfig = {}): McpToolContext {
  return { client: new BigQueryReservationClient(config) };
}

export async function callTool(name: string, input: unknown, context: McpToolContext): Promise<unknown> {
  const tool = MCP_TOOLS.find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`Unknown MCP tool: ${name}`);
  return tool.handler(input, context);
}

export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
