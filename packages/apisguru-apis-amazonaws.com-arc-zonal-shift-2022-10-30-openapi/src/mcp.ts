import { z } from "zod";
import {
  ApiError,
  ZonalShiftClient,
  type GetManagedResourceResponse,
  type ListManagedResourcesResponse,
  type ListZonalShiftsResponse,
  type ZonalShift,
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

/** Semantic MCP server exposing every operation of AWS ARC - Zonal Shift. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-arc-zonal-shift-2022-10-30-openapi";
const SERVER_VERSION = "2022-10-30";

const zonalShiftIdSchema = z
  .string()
  .min(6)
  .max(36)
  .regex(/^[A-Za-z0-9-]+$/)
  .describe("The internally-generated identifier of a zonal shift");

const resourceIdentifierSchema = z
  .string()
  .min(8)
  .max(1024)
  .describe("The Amazon Resource Name (ARN) of a resource registered for zonal shifts");

const commentSchema = z
  .string()
  .max(128)
  .describe("A comment about the zonal shift; only the latest comment is retained");

const expiresInSchema = z
  .string()
  .regex(/^([1-9][0-9]*)(m|h)$/)
  .describe("How long the zonal shift stays active, e.g. 2h or 120m (maximum 72 hours)");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("The number of objects to return in this call");

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Pagination token from a previous NextToken response");

const cancelZonalShiftSchema = z
  .object({
    zonalShiftId: zonalShiftIdSchema,
  })
  .strict();

const updateZonalShiftSchema = z
  .object({
    zonalShiftId: zonalShiftIdSchema,
    comment: commentSchema.optional(),
    expiresIn: expiresInSchema.optional(),
  })
  .strict();

const getManagedResourceSchema = z
  .object({
    resourceIdentifier: resourceIdentifierSchema,
  })
  .strict();

const listManagedResourcesSchema = z
  .object({
    maxResults: maxResultsSchema.optional(),
    nextToken: nextTokenSchema.optional(),
  })
  .strict();

const listZonalShiftsSchema = z
  .object({
    maxResults: maxResultsSchema.optional(),
    nextToken: nextTokenSchema.optional(),
    status: z
      .enum(["ACTIVE", "EXPIRED", "CANCELED"])
      .optional()
      .describe("Filter zonal shifts by status"),
  })
  .strict();

const startZonalShiftSchema = z
  .object({
    awayFrom: z
      .string()
      .min(1)
      .max(20)
      .describe("The Availability Zone that traffic is moved away from"),
    comment: commentSchema,
    expiresIn: expiresInSchema,
    resourceIdentifier: resourceIdentifierSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: ZonalShiftClient): readonly McpTool[] {
  return [
    {
      name: "cancel_zonal_shift",
      description:
        "Cancel a zonal shift that you started for a resource, restoring traffic to the Availability Zone (DELETE /zonalshifts/{zonalShiftId}).",
      method: "DELETE",
      path: "/zonalshifts/{zonalShiftId}",
      operationId: "CancelZonalShift",
      inputSchema: cancelZonalShiftSchema,
      handler: (input) =>
        run(cancelZonalShiftSchema, input, async (parsed): Promise<ZonalShift> =>
          client.cancelZonalShift({ zonalShiftId: parsed.zonalShiftId })
        ),
    },
    {
      name: "update_zonal_shift",
      description:
        "Update an active zonal shift: set a new expiration or replace the comment (PATCH /zonalshifts/{zonalShiftId}).",
      method: "PATCH",
      path: "/zonalshifts/{zonalShiftId}",
      operationId: "UpdateZonalShift",
      inputSchema: updateZonalShiftSchema,
      handler: (input) =>
        run(updateZonalShiftSchema, input, async (parsed): Promise<ZonalShift> =>
          client.updateZonalShift({
            zonalShiftId: parsed.zonalShiftId,
            comment: parsed.comment,
            expiresIn: parsed.expiresIn,
          })
        ),
    },
    {
      name: "get_managed_resource",
      description:
        "Get the applied weights and active zonal shifts for a managed resource in this AWS Region (GET /managedresources/{resourceIdentifier}).",
      method: "GET",
      path: "/managedresources/{resourceIdentifier}",
      operationId: "GetManagedResource",
      inputSchema: getManagedResourceSchema,
      handler: (input) =>
        run(
          getManagedResourceSchema,
          input,
          async (parsed): Promise<GetManagedResourceResponse> =>
            client.getManagedResource({ resourceIdentifier: parsed.resourceIdentifier })
        ),
    },
    {
      name: "list_managed_resources",
      description:
        "List the resources in your account that are managed for zonal shifts, with their ARNs and Availability Zones (GET /managedresources).",
      method: "GET",
      path: "/managedresources",
      operationId: "ListManagedResources",
      inputSchema: listManagedResourcesSchema,
      handler: (input) =>
        run(
          listManagedResourcesSchema,
          input,
          async (parsed): Promise<ListManagedResourcesResponse> =>
            client.listManagedResources({
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
            })
        ),
    },
    {
      name: "list_zonal_shifts",
      description:
        "List the zonal shifts in your account in this AWS Region, optionally filtered by status (GET /zonalshifts).",
      method: "GET",
      path: "/zonalshifts",
      operationId: "ListZonalShifts",
      inputSchema: listZonalShiftsSchema,
      handler: (input) =>
        run(
          listZonalShiftsSchema,
          input,
          async (parsed): Promise<ListZonalShiftsResponse> =>
            client.listZonalShifts({
              maxResults: parsed.maxResults,
              nextToken: parsed.nextToken,
              status: parsed.status,
            })
        ),
    },
    {
      name: "start_zonal_shift",
      description:
        "Start a zonal shift to move load balancer traffic away from an Availability Zone for a managed resource (POST /zonalshifts).",
      method: "POST",
      path: "/zonalshifts",
      operationId: "StartZonalShift",
      inputSchema: startZonalShiftSchema,
      handler: (input) =>
        run(startZonalShiftSchema, input, async (parsed): Promise<ZonalShift> =>
          client.startZonalShift({
            awayFrom: parsed.awayFrom,
            comment: parsed.comment,
            expiresIn: parsed.expiresIn,
            resourceIdentifier: parsed.resourceIdentifier,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: ZonalShiftClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new ZonalShiftClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new ZonalShiftClient());
