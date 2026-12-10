import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CheckCapacityNameAvailabilityParameters,
  type CheckCapacityNameAvailabilityResult,
  type ClientOptions,
  type DedicatedCapacities,
  type DedicatedCapacity,
  type DedicatedCapacityUpdateParameters,
  type OperationListResult,
  type SkuEnumerationForExistingResourceResult,
  type SkuEnumerationForNewResourceResult,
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

/** Semantic MCP server exposing every operation of the Power BI Dedicated API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-powerbidedicated-2017-10-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.PowerBIDedicated";
const LOCATION_BASE = `${SUB_BASE}/locations/{location}`;
const RG_BASE = "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.PowerBIDedicated";
const CAPACITY_BASE = `${RG_BASE}/capacities/{dedicatedCapacityName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("A unique identifier for a Microsoft Azure subscription.");

const locationSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The region name which the operation will lookup into, e.g. West US.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the Azure Resource group of which a given PowerBIDedicated capacity is part.");

const capacityNameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-z][a-z0-9]*$/)
  .describe("The name of the Dedicated capacity, 3-63 lowercase alphanumeric characters.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-10-01).");

const skuSchema = z
  .object({
    name: z.string().min(1).describe("Name of the SKU level."),
    tier: z.enum(["PBIE_Azure"]).optional().describe("The Azure pricing tier to which the SKU applies."),
  })
  .strict();

const administratorsSchema = z
  .object({
    members: z.array(z.string()).optional().describe("An array of administrator user identities."),
  })
  .strict();

const mutablePropertiesSchema = z
  .object({
    administration: administratorsSchema.optional(),
  })
  .strict();

const capacityBodySchema = z
  .object({
    location: z.string().min(1).describe("Location of the PowerBI Dedicated resource."),
    sku: skuSchema,
    tags: z.record(z.string()).optional(),
    properties: mutablePropertiesSchema.optional(),
  })
  .strict();

const updateParametersSchema = z
  .object({
    sku: skuSchema.optional(),
    tags: z.record(z.string()).optional(),
    properties: mutablePropertiesSchema.optional(),
  })
  .strict();

const checkNameBodySchema = z
  .object({
    name: z
      .string()
      .min(3)
      .max(63)
      .regex(/^[a-z][a-z0-9]*$/)
      .optional()
      .describe("Name for checking availability."),
    type: z.string().optional().describe("The resource type of PowerBI dedicated."),
  })
  .strict();

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const locationSchemaInput = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    body: checkNameBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const capacitySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dedicatedCapacityName: capacityNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const capacityWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dedicatedCapacityName: capacityNameSchema,
    body: capacityBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const capacityWithUpdateBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    dedicatedCapacityName: capacityNameSchema,
    body: updateParametersSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "operations_list",
      description:
        "Lists all of the available PowerBIDedicated REST API operations from GET /providers/Microsoft.PowerBIDedicated/operations.",
      method: "GET",
      path: "/providers/Microsoft.PowerBIDedicated/operations",
      operationId: "Operations_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<OperationListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "capacities_list",
      description: "Lists all the Dedicated capacities for the given subscription.",
      method: "GET",
      path: `${SUB_BASE}/capacities`,
      operationId: "Capacities_List",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<DedicatedCapacities> =>
          client.capacitiesList(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "capacities_check_name_availability",
      description: "Checks whether a Dedicated capacity name is available in the target location.",
      method: "POST",
      path: `${LOCATION_BASE}/checkNameAvailability`,
      operationId: "Capacities_CheckNameAvailability",
      inputSchema: locationSchemaInput,
      handler: (input) =>
        run(locationSchemaInput, input, async (parsed): Promise<CheckCapacityNameAvailabilityResult> =>
          client.capacitiesCheckNameAvailability(
            { subscriptionId: parsed.subscriptionId, location: parsed.location },
            parsed.body as CheckCapacityNameAvailabilityParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "capacities_list_skus",
      description: "Lists eligible SKUs for the PowerBI Dedicated resource provider.",
      method: "GET",
      path: `${SUB_BASE}/skus`,
      operationId: "Capacities_ListSkus",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<SkuEnumerationForNewResourceResult> =>
          client.capacitiesListSkus(parsed.subscriptionId, { apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "capacities_list_by_resource_group",
      description: "Gets all the Dedicated capacities for the given resource group.",
      method: "GET",
      path: `${RG_BASE}/capacities`,
      operationId: "Capacities_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<DedicatedCapacities> =>
          client.capacitiesListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "capacities_delete",
      description: "Deletes the specified Dedicated capacity (long running operation).",
      method: "DELETE",
      path: CAPACITY_BASE,
      operationId: "Capacities_Delete",
      inputSchema: capacitySchema,
      handler: (input) =>
        run(capacitySchema, input, async (parsed): Promise<void> =>
          client.capacitiesDelete(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              dedicatedCapacityName: parsed.dedicatedCapacityName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "capacities_get_details",
      description: "Gets details about the specified Dedicated capacity.",
      method: "GET",
      path: CAPACITY_BASE,
      operationId: "Capacities_GetDetails",
      inputSchema: capacitySchema,
      handler: (input) =>
        run(capacitySchema, input, async (parsed): Promise<DedicatedCapacity> =>
          client.capacitiesGetDetails(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              dedicatedCapacityName: parsed.dedicatedCapacityName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "capacities_update",
      description: "Updates the current state of the specified Dedicated capacity (long running operation).",
      method: "PATCH",
      path: CAPACITY_BASE,
      operationId: "Capacities_Update",
      inputSchema: capacityWithUpdateBodySchema,
      handler: (input) =>
        run(capacityWithUpdateBodySchema, input, async (parsed): Promise<DedicatedCapacity> =>
          client.capacitiesUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              dedicatedCapacityName: parsed.dedicatedCapacityName,
            },
            parsed.body as DedicatedCapacityUpdateParameters,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "capacities_create",
      description: "Provisions the specified Dedicated capacity from the request configuration (long running operation).",
      method: "PUT",
      path: CAPACITY_BASE,
      operationId: "Capacities_Create",
      inputSchema: capacityWithBodySchema,
      handler: (input) =>
        run(capacityWithBodySchema, input, async (parsed): Promise<DedicatedCapacity> =>
          client.capacitiesCreate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              dedicatedCapacityName: parsed.dedicatedCapacityName,
            },
            parsed.body as DedicatedCapacity,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "capacities_resume",
      description: "Resumes operation of the specified Dedicated capacity instance (long running operation).",
      method: "POST",
      path: `${CAPACITY_BASE}/resume`,
      operationId: "Capacities_Resume",
      inputSchema: capacitySchema,
      handler: (input) =>
        run(capacitySchema, input, async (parsed): Promise<void> =>
          client.capacitiesResume(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              dedicatedCapacityName: parsed.dedicatedCapacityName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "capacities_list_skus_for_capacity",
      description: "Lists eligible SKUs for a PowerBI Dedicated resource.",
      method: "GET",
      path: `${CAPACITY_BASE}/skus`,
      operationId: "Capacities_ListSkusForCapacity",
      inputSchema: capacitySchema,
      handler: (input) =>
        run(capacitySchema, input, async (parsed): Promise<SkuEnumerationForExistingResourceResult> =>
          client.capacitiesListSkusForCapacity(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              dedicatedCapacityName: parsed.dedicatedCapacityName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "capacities_suspend",
      description: "Suspends operation of the specified Dedicated capacity instance (long running operation).",
      method: "POST",
      path: `${CAPACITY_BASE}/suspend`,
      operationId: "Capacities_Suspend",
      inputSchema: capacitySchema,
      handler: (input) =>
        run(capacitySchema, input, async (parsed): Promise<void> =>
          client.capacitiesSuspend(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              dedicatedCapacityName: parsed.dedicatedCapacityName,
            },
            { apiVersion: parsed.apiVersion }
          )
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
      tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
