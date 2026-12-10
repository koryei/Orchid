import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type CreateFromJsonScaleUnitParametersList,
  type JsonValue,
  type ScaleOutScaleUnitParametersList,
  type ScaleUnit,
  type ScaleUnitList,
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

/** Semantic MCP server exposing every operation of the Scale Unit API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-scaleunit-2016-05-01-swagger";
const SERVER_VERSION = "2016.5.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Fabric.Admin/fabricLocations/{location}/scaleUnits";
const ITEM_PATH = `${COLLECTION_PATH}/{scaleUnit}`;
const CREATE_FROM_JSON_PATH = `${ITEM_PATH}/createFromJson`;
const SCALE_OUT_PATH = `${ITEM_PATH}/scaleOut`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Subscription credentials that uniquely identify the Azure subscription.");
const resourceGroupNameSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Name of the resource group.");
const locationSchema = z.string().min(1).optional().describe("Location of the resource.");
const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional()
  .describe("Client API version, e.g. 2016-05-01");
const scaleUnitSchema = z.string().min(1).describe("Name of the scale unit.");

const networkDefinitionSchema = z
  .object({
    subnet: z.array(z.string()).optional().describe("Subnet IP mask, e.g. 10.0.0.0/25."),
    vlanId: z.array(z.string()).optional().describe("The Vlan ID of the subnet."),
  })
  .strict();

const physicalNodeSchema = z
  .object({
    bmcIpAddress: z.string().optional().describe("BMC address of the physical machine."),
    name: z.string().optional().describe("Computer name of the physical machine."),
  })
  .strict();

const createFromJsonBodySchema = z
  .object({
    clusterName: z.string().optional().describe("Cluster name for the new scale unit."),
    infrastructureNetwork: networkDefinitionSchema.optional(),
    netQosPriority: z.number().int().optional().describe("The network QOS priority setting."),
    physicalNodes: z.array(physicalNodeSchema).optional(),
    softwareBgpAsn: z.string().optional(),
    storageNetwork: networkDefinitionSchema.optional(),
    torSwitchBgpAsn: z.string().optional(),
    torSwitchBgpPeerIp: z.array(z.string()).optional(),
  })
  .strict()
  .describe("A list of input data that allows for creating the new scale unit.");

const scaleOutNodeSchema = z
  .object({
    bmcIpv4Address: z.string().optional().describe("BMC address of the physical machine."),
    computerName: z.string().optional().describe("Computer name of the physical machine."),
  })
  .strict();

const scaleOutBodySchema = z
  .object({
    awaitStorageConvergence: z.boolean().optional(),
    nodeList: z.array(scaleOutNodeSchema).optional(),
  })
  .strict()
  .describe("A list of input data that allows for adding a set of scale unit nodes.");

const scaleUnitsListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
    filter: z.string().optional().describe("OData filter parameter."),
  })
  .strict();

const scaleUnitsGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    scaleUnit: scaleUnitSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const scaleUnitsCreateFromJsonSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    scaleUnit: scaleUnitSchema,
    apiVersion: apiVersionSchema,
    body: createFromJsonBodySchema,
  })
  .strict();

const scaleUnitsScaleOutSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    location: locationSchema,
    scaleUnit: scaleUnitSchema,
    apiVersion: apiVersionSchema,
    body: scaleOutBodySchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "accepted" }] };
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
      name: "scale_units_list",
      description: `Returns a list of all scale units at a location via GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "ScaleUnits_List",
      inputSchema: scaleUnitsListSchema,
      handler: (input) =>
        run(scaleUnitsListSchema, input, async (parsed): Promise<ScaleUnitList> =>
          client.scaleUnitsList({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
            filter: parsed.filter,
          })
        ),
    },
    {
      name: "scale_units_get",
      description: `Returns the requested scale unit via GET ${ITEM_PATH}.`,
      method: "GET",
      path: ITEM_PATH,
      operationId: "ScaleUnits_Get",
      inputSchema: scaleUnitsGetSchema,
      handler: (input) =>
        run(scaleUnitsGetSchema, input, async (parsed): Promise<ScaleUnit> =>
          client.scaleUnitsGet({
            subscriptionId: parsed.subscriptionId,
            resourceGroupName: parsed.resourceGroupName,
            location: parsed.location,
            scaleUnit: parsed.scaleUnit,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "scale_units_create_from_json",
      description: `Adds a new scale unit via POST ${CREATE_FROM_JSON_PATH}.`,
      method: "POST",
      path: CREATE_FROM_JSON_PATH,
      operationId: "ScaleUnits_CreateFromJson",
      inputSchema: scaleUnitsCreateFromJsonSchema,
      handler: (input) =>
        run(
          scaleUnitsCreateFromJsonSchema,
          input,
          async (parsed): Promise<JsonValue | undefined> =>
            client.scaleUnitsCreateFromJson({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              scaleUnit: parsed.scaleUnit,
              apiVersion: parsed.apiVersion,
              body: parsed.body as CreateFromJsonScaleUnitParametersList,
            })
        ),
    },
    {
      name: "scale_units_scale_out",
      description: `Scales out a scale unit via POST ${SCALE_OUT_PATH}.`,
      method: "POST",
      path: SCALE_OUT_PATH,
      operationId: "ScaleUnits_ScaleOut",
      inputSchema: scaleUnitsScaleOutSchema,
      handler: (input) =>
        run(
          scaleUnitsScaleOutSchema,
          input,
          async (parsed): Promise<JsonValue | undefined> =>
            client.scaleUnitsScaleOut({
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              location: parsed.location,
              scaleUnit: parsed.scaleUnit,
              apiVersion: parsed.apiVersion,
              body: parsed.body as ScaleOutScaleUnitParametersList,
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

export type { ClientOptions };
