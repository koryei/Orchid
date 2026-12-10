import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions, type PlanAcquisition, type PlanAcquisitionList } from "./client";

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

/** Semantic MCP server exposing every operation of the acquired-plans API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-acquiredplan-2015-11-01-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Subscriptions.Admin/subscriptions/{targetSubscriptionId}/acquiredPlans";
const ITEM_PATH = `${COLLECTION_PATH}/{planAcquisitionId}`;

const idSchema = z.string().min(1).describe("Azure subscription identifier (GUID)");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2015-11-01");

const collectionSchema = z
  .object({
    subscriptionId: idSchema,
    targetSubscriptionId: idSchema.describe("The target subscription ID"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const itemSchema = z
  .object({
    subscriptionId: idSchema,
    targetSubscriptionId: idSchema.describe("The target subscription ID"),
    planAcquisitionId: z.string().min(1).describe("The plan acquisition identifier"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const provisioningStateSchema = z.enum(["NotSpecified", "Accepted", "Failed", "Succeeded"]);

const planAcquisitionSchema = z
  .object({
    acquisitionId: z.string().optional().describe("Acquisition identifier"),
    acquisitionTime: z.string().optional().describe("Acquisition time (ISO-8601 date-time)"),
    externalReferenceId: z.string().optional().describe("External reference identifier"),
    id: z.string().optional().describe("Identifier in the tenant subscription context"),
    planId: z.string().optional().describe("Plan identifier in the tenant subscription context"),
    provisioningState: provisioningStateSchema.optional().describe("Provisioning state of the plan"),
  })
  .strict();

const createSchema = z
  .object({
    subscriptionId: idSchema,
    targetSubscriptionId: idSchema.describe("The target subscription ID"),
    planAcquisitionId: z.string().min(1).describe("The plan acquisition identifier"),
    body: planAcquisitionSchema.describe("The new acquired plan"),
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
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
      name: "acquired_plans_list",
      description:
        "Get a collection of all acquired plans that a subscription has access to (GET acquiredPlans).",
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "AcquiredPlans_List",
      inputSchema: collectionSchema,
      handler: (input) =>
        run(collectionSchema, input, async (parsed): Promise<PlanAcquisitionList> =>
          client.acquiredPlansList(parsed)
        ),
    },
    {
      name: "acquired_plans_get",
      description:
        "Gets the specified plan acquired by a subscription consuming the offer (GET acquiredPlans/{planAcquisitionId}).",
      method: "GET",
      path: ITEM_PATH,
      operationId: "AcquiredPlans_Get",
      inputSchema: itemSchema,
      handler: (input) =>
        run(itemSchema, input, async (parsed): Promise<PlanAcquisition> => client.acquiredPlansGet(parsed)),
    },
    {
      name: "acquired_plans_delete",
      description: "Deletes an acquired plan (DELETE acquiredPlans/{planAcquisitionId}).",
      method: "DELETE",
      path: ITEM_PATH,
      operationId: "AcquiredPlans_Delete",
      inputSchema: itemSchema,
      handler: (input) => run(itemSchema, input, async (parsed): Promise<void> => client.acquiredPlansDelete(parsed)),
    },
    {
      name: "acquired_plans_create",
      description: "Creates an acquired plan (PUT acquiredPlans/{planAcquisitionId}).",
      method: "PUT",
      path: ITEM_PATH,
      operationId: "AcquiredPlans_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<PlanAcquisition> => client.acquiredPlansCreate(parsed)),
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
