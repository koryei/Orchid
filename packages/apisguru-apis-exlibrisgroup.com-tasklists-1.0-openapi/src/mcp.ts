import { z } from "zod";
import {
  ApiError,
  TaskListsClient,
  type ClientOptions,
  type Printout,
  type PrintoutList,
  type RequestedResourceList,
  type ResourceSharingRequest,
  type ResourceSharingRequestList,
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

/** Semantic MCP server exposing every operation of the Task Lists API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-exlibrisgroup.com-tasklists-1.0-openapi";
const SERVER_VERSION = "1.0";

/** Identifier segment shared by path parameters such as printout IDs. */
const identifier = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

const shortText = (label: string): z.ZodString =>
  z.string().min(1).max(255).describe(label);

const optionalText = (label: string): z.ZodOptional<z.ZodString> =>
  z.string().max(255).optional().describe(label);

const limitField = z.number().int().min(0).max(100).optional().describe("Limits the number of results (0-100, default 10).");
const offsetField = z.number().int().min(0).optional().describe("Offset of the results returned (default 0).");

const printoutFilters = {
  letter: optionalText("Printout Name."),
  status: optionalText("Printout status: Printed, Pending or Canceled."),
  printer_id: optionalText("Printout Printer."),
  printout_id: optionalText("Comma separated list of Printout IDs (up to 100). Overrides the other filters."),
  limit: limitField,
  offset: offsetField,
};

const getPrintoutsSchema = z.object(printoutFilters).strict();

const actOnPrintoutsSchema = z
  .object({
    ...printoutFilters,
    op: shortText("The operation to perform: 'mark_as_printed' or 'mark_as_canceled'."),
  })
  .strict();

const printoutIdSchema = z.object({ printout_id: identifier("printout_id", "129313760000121") }).strict();

const actOnPrintoutSchema = z
  .object({
    printout_id: identifier("printout_id", "129313760000121"),
    op: shortText("The operation to perform: 'mark_as_printed' or 'mark_as_canceled'."),
  })
  .strict();

const getRequestedResourcesSchema = z
  .object({
    library: shortText("The library of the circulation desk or department where the resources are located."),
    circ_desk: shortText("The circulation desk where the action is being performed."),
    location: optionalText("The location code."),
    order_by: optionalText("Result ordering: location or call_number (default)."),
    direction: optionalText("Order direction (default asc)."),
    pickup_inst: optionalText("The pickup institution."),
    reported: optionalText("Show reported results: Y/N."),
    printed: optionalText("Show printed results: Y/N."),
    limit: limitField,
    offset: offsetField,
  })
  .strict();

const actOnRequestedResourcesSchema = z
  .object({
    library: optionalText("The library of the circulation desk or department where the resources are located."),
    circ_desk: optionalText("The circulation desk where the action is being performed."),
    op: optionalText("Operation to perform on the requests. Currently only 'mark_reported' is supported."),
    location: optionalText("The location code."),
    pickup_inst: optionalText("The pickup institution."),
    reported: optionalText("Show reported results: Y/N."),
    printed: optionalText("Show printed results: Y/N."),
  })
  .strict();

const lendingFilters = {
  library: optionalText("The resource sharing library."),
  status: optionalText("The workflow step status of the lending requests."),
  printed: optionalText("The 'printed' value of the lending requests: Y or N."),
  reported: optionalText("The 'reported' value of the lending requests: Y or N."),
  partner: optionalText("Only lending requests from this partner."),
  requested_format: optionalText("Requested format of the resource."),
  supplied_format: optionalText("Supplied format of the resource."),
};

const getLendingRequestsSchema = z.object(lendingFilters).strict();

const actOnLendingRequestsSchema = z
  .object({
    ...lendingFilters,
    op: optionalText("Operation to perform on the requests. Currently only 'mark_reported' is supported."),
  })
  .strict();

const emptySchema = z.object({}).strict();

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
export function createMcpTools(client: TaskListsClient): readonly McpTool[] {
  return [
    {
      name: "get_printouts",
      description:
        "Retrieve the list of letter printouts queued in Alma, filtered by letter, status, printer, IDs, limit and offset.",
      method: "GET",
      path: "/almaws/v1/task-lists/printouts",
      operationId: "getPrintouts",
      inputSchema: getPrintoutsSchema,
      handler: (input) =>
        run(getPrintoutsSchema, input, async (parsed): Promise<PrintoutList> => client.getPrintouts(parsed)),
    },
    {
      name: "act_on_printouts",
      description:
        "Mark printouts as printed or canceled in bulk (up to 10,000 records) using op=mark_as_printed or op=mark_as_canceled.",
      method: "POST",
      path: "/almaws/v1/task-lists/printouts",
      operationId: "actOnPrintouts",
      inputSchema: actOnPrintoutsSchema,
      handler: (input) =>
        run(actOnPrintoutsSchema, input, async (parsed): Promise<PrintoutList> =>
          client.actOnPrintouts(parsed)
        ),
    },
    {
      name: "get_printout",
      description: "Retrieve a single printout, including its letter body, printer and status, by printout ID.",
      method: "GET",
      path: "/almaws/v1/task-lists/printouts/{printout_id}",
      operationId: "getPrintout",
      inputSchema: printoutIdSchema,
      handler: (input) =>
        run(printoutIdSchema, input, async (parsed): Promise<Printout> =>
          client.getPrintout(parsed.printout_id)
        ),
    },
    {
      name: "act_on_printout",
      description: "Operate on a single printout by ID: mark it as printed or as canceled.",
      method: "POST",
      path: "/almaws/v1/task-lists/printouts/{printout_id}",
      operationId: "actOnPrintout",
      inputSchema: actOnPrintoutSchema,
      handler: (input) =>
        run(actOnPrintoutSchema, input, async (parsed): Promise<Printout> =>
          client.actOnPrintout(parsed.printout_id, parsed.op)
        ),
    },
    {
      name: "get_requested_resources",
      description:
        "List the requested resources waiting on the shelf for a given library and circulation desk, with paging and ordering.",
      method: "GET",
      path: "/almaws/v1/task-lists/requested-resources",
      operationId: "getRequestedResources",
      inputSchema: getRequestedResourcesSchema,
      handler: (input) =>
        run(getRequestedResourcesSchema, input, async (parsed): Promise<RequestedResourceList> =>
          client.getRequestedResources(parsed)
        ),
    },
    {
      name: "act_on_requested_resources",
      description: "Perform an action (currently 'mark_reported') on shelf-list requested resources matching the filters.",
      method: "POST",
      path: "/almaws/v1/task-lists/requested-resources",
      operationId: "actOnRequestedResources",
      inputSchema: actOnRequestedResourcesSchema,
      handler: (input) =>
        run(actOnRequestedResourcesSchema, input, async (parsed): Promise<RequestedResourceList> =>
          client.actOnRequestedResources(parsed)
        ),
    },
    {
      name: "get_lending_requests",
      description:
        "List resource sharing lending requests by library, workflow status, printed/reported flags, partner and formats.",
      method: "GET",
      path: "/almaws/v1/task-lists/rs/lending-requests",
      operationId: "getLendingRequests",
      inputSchema: getLendingRequestsSchema,
      handler: (input) =>
        run(getLendingRequestsSchema, input, async (parsed): Promise<ResourceSharingRequestList> =>
          client.getLendingRequests(parsed)
        ),
    },
    {
      name: "act_on_lending_requests",
      description: "Perform an action (currently 'mark_reported') on the lending requests matching the filters.",
      method: "POST",
      path: "/almaws/v1/task-lists/rs/lending-requests",
      operationId: "actOnLendingRequests",
      inputSchema: actOnLendingRequestsSchema,
      handler: (input) =>
        run(actOnLendingRequestsSchema, input, async (parsed): Promise<ResourceSharingRequest> =>
          client.actOnLendingRequests(parsed)
        ),
    },
    {
      name: "get_test",
      description: "Verify that the API key is configured correctly (read permission) for the task-lists API.",
      method: "GET",
      path: "/almaws/v1/task-lists/test",
      operationId: "getTest",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<Record<string, unknown>> => client.getTest()),
    },
    {
      name: "post_test",
      description: "Verify that the API key is configured correctly including write permission for the task-lists API.",
      method: "POST",
      path: "/almaws/v1/task-lists/test",
      operationId: "postTest",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<Record<string, unknown>> => client.postTest()),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TaskListsClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TaskListsClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TaskListsClient());

export type { ClientOptions };
