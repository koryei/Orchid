import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Assignment,
  type CapacityCommitment,
  type CommonQuery,
  type Empty,
  type ListAssignmentsResponse,
  type ListCapacityCommitmentsResponse,
  type ListReservationsResponse,
  type Reservation,
  type SearchAllAssignmentsResponse,
  type SearchAssignmentsResponse,
  type SplitCapacityCommitmentResponse,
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

/** Semantic MCP server exposing every operation of the BigQuery Reservation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-bigqueryreservation-v1-openapi";
const SERVER_VERSION = "1.0.0";

const commonShape = {
  xgafv: z.enum(["1", "2"]).optional().describe("V1 error format"),
  accessToken: z.string().min(1).optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().min(1).optional().describe("JSONP callback name"),
  fields: z.string().min(1).optional().describe("Selector for a partial response"),
  key: z.string().min(1).optional().describe("API key"),
  oauthToken: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Indent the response"),
  quotaUser: z.string().max(40).optional().describe("Quota user identifier"),
  uploadType: z.string().min(1).optional().describe("Legacy upload protocol"),
  uploadProtocol: z.string().min(1).optional().describe("Upload protocol"),
};

/** Forward only the legacy Google query parameters of a parsed tool input. */
function legacyQuery(params: CommonQuery): CommonQuery {
  return {
    xgafv: params.xgafv,
    accessToken: params.accessToken,
    alt: params.alt,
    callback: params.callback,
    fields: params.fields,
    key: params.key,
    oauthToken: params.oauthToken,
    prettyPrint: params.prettyPrint,
    quotaUser: params.quotaUser,
    uploadType: params.uploadType,
    uploadProtocol: params.uploadProtocol,
  };
}

const nameSchema = z
  .string()
  .min(1)
  .describe("Required. Resource name, e.g. projects/myproject/locations/US/reservations/team1-prod");

const parentSchema = z
  .string()
  .min(1)
  .describe("Required. Parent resource name, e.g. projects/myproject/locations/US");

const pageSizeSchema = z.number().int().min(1).optional().describe("Maximum number of items to return");
const pageTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("next_page_token value from a previous List request");
const querySchema = z
  .string()
  .min(1)
  .optional()
  .describe("Resource name of the assignee, e.g. projects/myproject");

const assignmentSchema: z.ZodType<Assignment> = z
  .object({
    assignee: z.string().optional().describe("The resource which will use the reservation"),
    jobType: z
      .enum(["JOB_TYPE_UNSPECIFIED", "PIPELINE", "QUERY", "ML_EXTERNAL", "BACKGROUND"])
      .optional()
      .describe("Which type of jobs will use the reservation"),
    name: z.string().optional().describe("Output only. Name of the resource"),
    state: z.enum(["STATE_UNSPECIFIED", "PENDING", "ACTIVE"]).optional().describe("Output only. State"),
  })
  .strict();

const capacityCommitmentSchema: z.ZodType<CapacityCommitment> = z
  .object({
    commitmentEndTime: z.string().optional(),
    commitmentStartTime: z.string().optional(),
    edition: z.enum(["EDITION_UNSPECIFIED", "STANDARD", "ENTERPRISE", "ENTERPRISE_PLUS"]).optional(),
    isFlatRate: z.boolean().optional(),
    multiRegionAuxiliary: z.boolean().optional(),
    name: z.string().optional(),
    plan: z.string().optional().describe("Capacity commitment plan"),
    renewalPlan: z.string().optional().describe("Plan after commitment_end_time passes"),
    slotCount: z.string().optional().describe("Number of slots in this commitment (int64 as string)"),
    state: z.enum(["STATE_UNSPECIFIED", "PENDING", "ACTIVE", "FAILED"]).optional(),
  })
  .strict();

const reservationSchema: z.ZodType<Reservation> = z
  .object({
    autoscale: z
      .object({
        currentSlots: z.string().optional(),
        maxSlots: z.string().optional().describe("Number of slots to be scaled when needed"),
      })
      .strict()
      .optional(),
    concurrency: z.string().optional().describe("Job concurrency target (int64 as string)"),
    creationTime: z.string().optional(),
    edition: z.enum(["EDITION_UNSPECIFIED", "STANDARD", "ENTERPRISE", "ENTERPRISE_PLUS"]).optional(),
    ignoreIdleSlots: z.boolean().optional(),
    multiRegionAuxiliary: z.boolean().optional(),
    name: z.string().optional(),
    slotCapacity: z.string().optional().describe("Baseline slots (int64 as string)"),
    updateTime: z.string().optional(),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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

const deleteInputSchema = z
  .object({
    name: nameSchema,
    force: z.boolean().optional().describe("Force delete commitments even if assignments exist"),
    ...commonShape,
  })
  .strict();

const getInputSchema = z.object({ name: nameSchema, ...commonShape }).strict();

const patchInputSchema = z
  .object({
    name: nameSchema,
    updateMask: z.string().min(1).optional().describe("Fields to be updated"),
    body: assignmentSchema.optional().describe("The assignment payload"),
    ...commonShape,
  })
  .strict();

const moveInputSchema = z
  .object({
    name: nameSchema,
    body: z
      .object({
        assignmentId: z.string().optional().describe("The optional assignment ID"),
        destinationId: z.string().optional().describe("The new reservation ID"),
      })
      .strict()
      .optional()
      .describe("The move payload"),
    ...commonShape,
  })
  .strict();

const splitInputSchema = z
  .object({
    name: nameSchema,
    body: z
      .object({ slotCount: z.string().optional().describe("Slots after the split (int64 as string)") })
      .strict()
      .optional()
      .describe("The split payload"),
    ...commonShape,
  })
  .strict();

const listAssignmentsInputSchema = z
  .object({
    parent: parentSchema,
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const createAssignmentInputSchema = z
  .object({
    parent: parentSchema,
    assignmentId: z.string().max(64).optional().describe("The optional assignment ID"),
    body: assignmentSchema.optional().describe("The assignment payload"),
    ...commonShape,
  })
  .strict();

const listCapacityCommitmentsInputSchema = z
  .object({
    parent: parentSchema,
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const createCapacityCommitmentInputSchema = z
  .object({
    parent: parentSchema,
    capacityCommitmentId: z.string().max(64).optional().describe("The optional capacity commitment ID"),
    enforceSingleAdminProjectPerOrg: z
      .boolean()
      .optional()
      .describe("Fail if another project in the organization has a capacity commitment"),
    body: capacityCommitmentSchema.optional().describe("The capacity commitment payload"),
    ...commonShape,
  })
  .strict();

const mergeInputSchema = z
  .object({
    parent: parentSchema,
    body: z
      .object({
        capacityCommitmentIds: z.array(z.string()).optional().describe("IDs of commitments to merge"),
      })
      .strict()
      .optional()
      .describe("The merge payload"),
    ...commonShape,
  })
  .strict();

const listReservationsInputSchema = z
  .object({
    parent: parentSchema,
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    ...commonShape,
  })
  .strict();

const createReservationInputSchema = z
  .object({
    parent: parentSchema,
    reservationId: z.string().max(64).optional().describe("The reservation ID"),
    body: reservationSchema.optional().describe("The reservation payload"),
    ...commonShape,
  })
  .strict();

const searchAllAssignmentsInputSchema = z
  .object({
    parent: parentSchema,
    pageSize: pageSizeSchema,
    pageToken: pageTokenSchema,
    query: querySchema,
    ...commonShape,
  })
  .strict();

const searchAssignmentsInputSchema = searchAllAssignmentsInputSchema;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "delete_assignment",
      description:
        "Delete an assignment without expansion; optional force also deletes commitments (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "bigqueryreservation.projects.locations.reservations.assignments.delete",
      inputSchema: deleteInputSchema,
      handler: (input) =>
        run(deleteInputSchema, input, async (parsed): Promise<Empty> =>
          client.deleteAssignment({
            name: parsed.name,
            force: parsed.force,
            ...legacyQuery(parsed),
          })
        ),
    },
    {
      name: "get_reservation",
      description: "Return information about a reservation (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "bigqueryreservation.projects.locations.reservations.get",
      inputSchema: getInputSchema,
      handler: (input) =>
        run(getInputSchema, input, async (parsed): Promise<Reservation> =>
          client.getReservation({ name: parsed.name, ...legacyQuery(parsed) })
        ),
    },
    {
      name: "patch_assignment",
      description: "Update an existing assignment; only the priority field can change (PATCH /v1/{name}).",
      method: "PATCH",
      path: "/v1/{name}",
      operationId: "bigqueryreservation.projects.locations.reservations.assignments.patch",
      inputSchema: patchInputSchema,
      handler: (input) =>
        run(patchInputSchema, input, async (parsed): Promise<Assignment> =>
          client.patchAssignment({
            name: parsed.name,
            updateMask: parsed.updateMask,
            body: parsed.body,
            ...legacyQuery(parsed),
          })
        ),
    },
    {
      name: "move_assignment",
      description: "Move an assignment under a new reservation transactionally (POST /v1/{name}:move).",
      method: "POST",
      path: "/v1/{name}:move",
      operationId: "bigqueryreservation.projects.locations.reservations.assignments.move",
      inputSchema: moveInputSchema,
      handler: (input) =>
        run(moveInputSchema, input, async (parsed): Promise<Assignment> =>
          client.moveAssignment({ name: parsed.name, body: parsed.body, ...legacyQuery(parsed) })
        ),
    },
    {
      name: "split_capacity_commitment",
      description:
        "Split a capacity commitment into two commitments of the same plan (POST /v1/{name}:split).",
      method: "POST",
      path: "/v1/{name}:split",
      operationId: "bigqueryreservation.projects.locations.capacityCommitments.split",
      inputSchema: splitInputSchema,
      handler: (input) =>
        run(splitInputSchema, input, async (parsed): Promise<SplitCapacityCommitmentResponse> =>
          client.splitCapacityCommitment({ name: parsed.name, body: parsed.body, ...legacyQuery(parsed) })
        ),
    },
    {
      name: "list_assignments",
      description:
        "List explicitly created assignments for a reservation, paged (GET /v1/{parent}/assignments).",
      method: "GET",
      path: "/v1/{parent}/assignments",
      operationId: "bigqueryreservation.projects.locations.reservations.assignments.list",
      inputSchema: listAssignmentsInputSchema,
      handler: (input) =>
        run(listAssignmentsInputSchema, input, async (parsed): Promise<ListAssignmentsResponse> =>
          client.listAssignments({
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...legacyQuery(parsed),
          })
        ),
    },
    {
      name: "create_assignment",
      description:
        "Create an assignment binding a project, folder or organization to a reservation (POST /v1/{parent}/assignments).",
      method: "POST",
      path: "/v1/{parent}/assignments",
      operationId: "bigqueryreservation.projects.locations.reservations.assignments.create",
      inputSchema: createAssignmentInputSchema,
      handler: (input) =>
        run(createAssignmentInputSchema, input, async (parsed): Promise<Assignment> =>
          client.createAssignment({
            parent: parsed.parent,
            assignmentId: parsed.assignmentId,
            body: parsed.body,
            ...legacyQuery(parsed),
          })
        ),
    },
    {
      name: "list_capacity_commitments",
      description:
        "List capacity commitments of the admin project in a location (GET /v1/{parent}/capacityCommitments).",
      method: "GET",
      path: "/v1/{parent}/capacityCommitments",
      operationId: "bigqueryreservation.projects.locations.capacityCommitments.list",
      inputSchema: listCapacityCommitmentsInputSchema,
      handler: (input) =>
        run(
          listCapacityCommitmentsInputSchema,
          input,
          async (parsed): Promise<ListCapacityCommitmentsResponse> =>
            client.listCapacityCommitments({
              parent: parsed.parent,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              ...legacyQuery(parsed),
            })
        ),
    },
    {
      name: "create_capacity_commitment",
      description:
        "Create a capacity commitment resource in a location (POST /v1/{parent}/capacityCommitments).",
      method: "POST",
      path: "/v1/{parent}/capacityCommitments",
      operationId: "bigqueryreservation.projects.locations.capacityCommitments.create",
      inputSchema: createCapacityCommitmentInputSchema,
      handler: (input) =>
        run(createCapacityCommitmentInputSchema, input, async (parsed): Promise<CapacityCommitment> =>
          client.createCapacityCommitment({
            parent: parsed.parent,
            capacityCommitmentId: parsed.capacityCommitmentId,
            enforceSingleAdminProjectPerOrg: parsed.enforceSingleAdminProjectPerOrg,
            body: parsed.body,
            ...legacyQuery(parsed),
          })
        ),
    },
    {
      name: "merge_capacity_commitments",
      description:
        "Merge capacity commitments of the same plan into one (POST /v1/{parent}/capacityCommitments:merge).",
      method: "POST",
      path: "/v1/{parent}/capacityCommitments:merge",
      operationId: "bigqueryreservation.projects.locations.capacityCommitments.merge",
      inputSchema: mergeInputSchema,
      handler: (input) =>
        run(mergeInputSchema, input, async (parsed): Promise<CapacityCommitment> =>
          client.mergeCapacityCommitments({
            parent: parsed.parent,
            body: parsed.body,
            ...legacyQuery(parsed),
          })
        ),
    },
    {
      name: "list_reservations",
      description: "List all reservations for a project in a location (GET /v1/{parent}/reservations).",
      method: "GET",
      path: "/v1/{parent}/reservations",
      operationId: "bigqueryreservation.projects.locations.reservations.list",
      inputSchema: listReservationsInputSchema,
      handler: (input) =>
        run(listReservationsInputSchema, input, async (parsed): Promise<ListReservationsResponse> =>
          client.listReservations({
            parent: parsed.parent,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            ...legacyQuery(parsed),
          })
        ),
    },
    {
      name: "create_reservation",
      description: "Create a new reservation resource (POST /v1/{parent}/reservations).",
      method: "POST",
      path: "/v1/{parent}/reservations",
      operationId: "bigqueryreservation.projects.locations.reservations.create",
      inputSchema: createReservationInputSchema,
      handler: (input) =>
        run(createReservationInputSchema, input, async (parsed): Promise<Reservation> =>
          client.createReservation({
            parent: parsed.parent,
            reservationId: parsed.reservationId,
            body: parsed.body,
            ...legacyQuery(parsed),
          })
        ),
    },
    {
      name: "search_all_assignments",
      description:
        "Look up assignments for a resource with hierarchy expansion (GET /v1/{parent}:searchAllAssignments).",
      method: "GET",
      path: "/v1/{parent}:searchAllAssignments",
      operationId: "bigqueryreservation.projects.locations.searchAllAssignments",
      inputSchema: searchAllAssignmentsInputSchema,
      handler: (input) =>
        run(
          searchAllAssignmentsInputSchema,
          input,
          async (parsed): Promise<SearchAllAssignmentsResponse> =>
            client.searchAllAssignments({
              parent: parsed.parent,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              query: parsed.query,
              ...legacyQuery(parsed),
            })
        ),
    },
    {
      name: "search_assignments",
      description:
        "Deprecated assignment lookup for a resource in a region (GET /v1/{parent}:searchAssignments).",
      method: "GET",
      path: "/v1/{parent}:searchAssignments",
      operationId: "bigqueryreservation.projects.locations.searchAssignments",
      inputSchema: searchAssignmentsInputSchema,
      handler: (input) =>
        run(
          searchAssignmentsInputSchema,
          input,
          async (parsed): Promise<SearchAssignmentsResponse> =>
            client.searchAssignments({
              parent: parsed.parent,
              pageSize: parsed.pageSize,
              pageToken: parsed.pageToken,
              query: parsed.query,
              ...legacyQuery(parsed),
            })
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
