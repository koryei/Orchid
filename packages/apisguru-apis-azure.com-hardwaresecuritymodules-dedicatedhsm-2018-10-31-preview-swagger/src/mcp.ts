import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type DedicatedHsm,
  type DedicatedHsmListResult,
  type DedicatedHsmPatchParameters,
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

/** Semantic MCP server exposing every operation of the Azure Dedicated HSM API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-hardwaresecuritymodules-dedicatedhsm-2018-10-31-preview-swagger";
const SERVER_VERSION = "0.0.1";

const LIST_PATH = "/subscriptions/{subscriptionId}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs";
const GROUP_LIST_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs";
const HSM_PATH = `${GROUP_LIST_PATH}/{name}`;

const subscriptionId = z
  .string()
  .min(1)
  .describe("Subscription credentials which uniquely identify the Microsoft Azure subscription");
const resourceGroupName = z
  .string()
  .min(1)
  .describe("The name of the Resource Group to which the dedicated HSM belongs");
const hsmName = z
  .string()
  .regex(/^[a-zA-Z0-9-]{3,24}$/, "name must match ^[a-zA-Z0-9-]{3,24}$")
  .describe("The name of the dedicated HSM");
const apiVersion = z.string().min(1).optional().describe("Client API version override");
const top = z
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Maximum number of results to return");

const tags = z.record(z.string()).describe("Resource tags");

const skuSchema = z
  .object({ name: z.literal("SafeNet Luna Network HSM A790").optional() })
  .strict()
  .describe("SKU of the dedicated HSM");

const networkProfileSchema = z
  .object({
    networkInterfaces: z
      .array(z.object({ id: z.string().optional(), privateIpAddress: z.string().optional() }).strict())
      .optional(),
    subnet: z.object({ id: z.string().optional() }).strict().optional(),
  })
  .strict()
  .describe("Network profile of the dedicated HSM");

const dedicatedHsmPropertiesSchema = z
  .object({
    networkProfile: networkProfileSchema.optional(),
    provisioningState: z
      .enum([
        "Succeeded",
        "Provisioning",
        "Allocating",
        "Connecting",
        "Failed",
        "CheckingQuota",
        "Deleting",
      ])
      .optional(),
    stampId: z.string().optional(),
    statusMessage: z.string().optional(),
  })
  .strict()
  .describe("Properties of the dedicated HSM");

const dedicatedHsmSchema = z
  .object({
    id: z.string().optional(),
    location: z.string().min(1).describe("The supported Azure location where the dedicated HSM should be created"),
    name: z.string().optional(),
    sku: skuSchema.optional(),
    tags: tags.optional(),
    type: z.string().optional(),
    zones: z.array(z.string()).optional(),
    properties: dedicatedHsmPropertiesSchema.optional(),
  })
  .strict()
  .describe("Dedicated HSM resource payload");

const patchSchema = z
  .object({ tags: tags.optional() })
  .strict()
  .describe("Patchable properties of the dedicated HSM");

const listBySubscriptionSchema = z
  .object({ subscriptionId: subscriptionId.optional(), top, apiVersion })
  .strict();

const listByResourceGroupSchema = z
  .object({ subscriptionId: subscriptionId.optional(), resourceGroupName, top, apiVersion })
  .strict();

const getSchema = z
  .object({ subscriptionId: subscriptionId.optional(), resourceGroupName, name: hsmName, apiVersion })
  .strict();

const createOrUpdateSchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    name: hsmName,
    apiVersion,
    body: dedicatedHsmSchema,
  })
  .strict();

const updateSchema = z
  .object({
    subscriptionId: subscriptionId.optional(),
    resourceGroupName,
    name: hsmName,
    apiVersion,
    body: patchSchema,
  })
  .strict();

const deleteSchema = z
  .object({ subscriptionId: subscriptionId.optional(), resourceGroupName, name: hsmName, apiVersion })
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "dedicated_hsm_list_by_subscription",
      description:
        "List the dedicated HSMs associated with a subscription from GET /subscriptions/{subscriptionId}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs.",
      method: "GET",
      path: LIST_PATH,
      operationId: "DedicatedHsm_ListBySubscription",
      inputSchema: listBySubscriptionSchema,
      handler: (input) =>
        run(listBySubscriptionSchema, input, async (parsed): Promise<DedicatedHsmListResult> =>
          client.dedicatedHsmListBySubscription({
            subscriptionId: parsed.subscriptionId,
            top: parsed.top,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "dedicated_hsm_list_by_resource_group",
      description:
        "List the dedicated HSMs in a subscription and resource group from GET /subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.HardwareSecurityModules/dedicatedHSMs.",
      method: "GET",
      path: GROUP_LIST_PATH,
      operationId: "DedicatedHsm_ListByResourceGroup",
      inputSchema: listByResourceGroupSchema,
      handler: (input) =>
        run(listByResourceGroupSchema, input, async (parsed): Promise<DedicatedHsmListResult> =>
          client.dedicatedHsmListByResourceGroup({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            top: parsed.top,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "dedicated_hsm_get",
      description: "Get the specified Azure dedicated HSM from GET .../dedicatedHSMs/{name}.",
      method: "GET",
      path: HSM_PATH,
      operationId: "DedicatedHsm_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<DedicatedHsm> =>
          client.dedicatedHsmGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "dedicated_hsm_create_or_update",
      description: "Create or update a dedicated HSM via PUT .../dedicatedHSMs/{name}.",
      method: "PUT",
      path: HSM_PATH,
      operationId: "DedicatedHsm_CreateOrUpdate",
      inputSchema: createOrUpdateSchema,
      handler: (input) =>
        run(createOrUpdateSchema, input, async (parsed): Promise<DedicatedHsm> =>
          client.dedicatedHsmCreateOrUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body,
          })
        ),
    },
    {
      name: "dedicated_hsm_update",
      description: "Update a dedicated HSM via PATCH .../dedicatedHSMs/{name}.",
      method: "PATCH",
      path: HSM_PATH,
      operationId: "DedicatedHsm_Update",
      inputSchema: updateSchema,
      handler: (input) =>
        run(updateSchema, input, async (parsed): Promise<DedicatedHsm> =>
          client.dedicatedHsmUpdate({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
            body: parsed.body as DedicatedHsmPatchParameters,
          })
        ),
    },
    {
      name: "dedicated_hsm_delete",
      description: "Delete the specified dedicated HSM via DELETE .../dedicatedHSMs/{name} (long-running).",
      method: "DELETE",
      path: HSM_PATH,
      operationId: "DedicatedHsm_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed): Promise<string> => {
          await client.dedicatedHsmDelete({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            name: parsed.name,
            apiVersion: parsed.apiVersion,
          });
          return "deleted";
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
