import { z } from "zod";
import { ApiError, OrchidClient, PAGINATED_OPERATION_IDS, type ClientOptions, type JsonObject } from "./client";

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

/** Semantic MCP server exposing every operation of the AWS IoT FleetWise API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-iotfleetwise-2021-06-17-openapi";
const SERVER_VERSION = "0.0.1";

const jsonValueSchema: z.ZodType<unknown> = z.lazy(() =>
  z.union([z.string(), z.number(), z.boolean(), z.null(), z.array(jsonValueSchema), z.record(jsonValueSchema)])
);

const bodySchema = z.record(jsonValueSchema).optional();
const maxResultsSchema = z.string().min(1).max(64).optional();
const nextTokenSchema = z.string().min(1).max(4096).optional();

const operationSchema = z.object({ body: bodySchema, maxResults: maxResultsSchema, nextToken: nextTokenSchema }).strict();

const nameSchema = z.string().min(1).max(100);
const arnSchema = z.string().min(1).max(2048);

const byNameSchema = z.object({ body: z.object({ name: nameSchema }).passthrough() }).strict();
const byFleetIdSchema = z.object({ body: z.object({ fleetId: nameSchema }).passthrough() }).strict();
const byVehicleNameSchema = z.object({ body: z.object({ vehicleName: nameSchema }).passthrough() }).strict();
const byNamePaginatedSchema = z
  .object({
    body: z.object({ name: nameSchema }).passthrough(),
    maxResults: maxResultsSchema,
    nextToken: nextTokenSchema,
  })
  .strict();
const byVehicleNamePaginatedSchema = z
  .object({
    body: z.object({ vehicleName: nameSchema }).passthrough(),
    maxResults: maxResultsSchema,
    nextToken: nextTokenSchema,
  })
  .strict();
const byFleetIdPaginatedSchema = z
  .object({
    body: z.object({ fleetId: nameSchema }).passthrough(),
    maxResults: maxResultsSchema,
    nextToken: nextTokenSchema,
  })
  .strict();

/** Shape every tool handler receives after schema validation. */
interface OperationInput {
  readonly body?: JsonObject;
  readonly maxResults?: string;
  readonly nextToken?: string;
}

function textResult(data: unknown): McpToolResult {
  return { content: [{ type: "text", text: typeof data === "string" ? data : JSON.stringify(data) }] };
}

function errorResult(error: unknown): McpToolResult {
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return { content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }], isError: true };
}

async function run(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: OperationInput) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: unknown;
  try {
    parsed = schema.parse(input);
  } catch (error) {
    return errorResult(error);
  }
  try {
    return textResult(await execute(parsed as OperationInput));
  } catch (error) {
    return errorResult(error);
  }
}

interface OperationDefinition {
  readonly name: string;
  readonly operationId: string;
  readonly description: string;
  readonly schema: z.ZodTypeAny;
  readonly paginated?: boolean;
}

const OPERATIONS: readonly OperationDefinition[] = [
  {
    name: "associate_vehicle_fleet",
    operationId: "AssociateVehicleFleet",
    description: "Adds, or associates, a vehicle with a fleet (vehicleName + fleetId).",
    schema: z.object({ body: z.object({ vehicleName: nameSchema, fleetId: nameSchema }).passthrough() }).strict(),
  },
  {
    name: "batch_create_vehicle",
    operationId: "BatchCreateVehicle",
    description: "Creates a group, or batch, of vehicles from a vehicles list.",
    schema: z.object({ body: z.object({ vehicles: z.array(jsonValueSchema).min(1) }).passthrough() }).strict(),
  },
  {
    name: "batch_update_vehicle",
    operationId: "BatchUpdateVehicle",
    description: "Updates a group, or batch, of vehicles from a vehicles list.",
    schema: z.object({ body: z.object({ vehicles: z.array(jsonValueSchema).min(1) }).passthrough() }).strict(),
  },
  {
    name: "create_campaign",
    operationId: "CreateCampaign",
    description: "Creates an orchestration of data collection rules (campaign).",
    schema: z
      .object({
        body: z
          .object({
            name: nameSchema,
            signalCatalogArn: arnSchema,
            targetArn: arnSchema,
            collectionScheme: z.record(jsonValueSchema),
          })
          .passthrough(),
      })
      .strict(),
  },
  {
    name: "create_decoder_manifest",
    operationId: "CreateDecoderManifest",
    description: "Creates the decoder manifest associated with a model manifest.",
    schema: z.object({ body: z.object({ name: nameSchema, modelManifestArn: arnSchema }).passthrough() }).strict(),
  },
  {
    name: "create_fleet",
    operationId: "CreateFleet",
    description: "Creates a fleet that represents a group of vehicles.",
    schema: z.object({ body: z.object({ fleetId: nameSchema, signalCatalogArn: arnSchema }).passthrough() }).strict(),
  },
  {
    name: "create_model_manifest",
    operationId: "CreateModelManifest",
    description: "Creates a vehicle model (model manifest) that specifies signals.",
    schema: z
      .object({
        body: z
          .object({ name: nameSchema, nodes: z.array(z.string()), signalCatalogArn: arnSchema })
          .passthrough(),
      })
      .strict(),
  },
  {
    name: "create_signal_catalog",
    operationId: "CreateSignalCatalog",
    description: "Creates a collection of standardized signals reused by vehicle models.",
    schema: z.object({ body: z.object({ name: nameSchema }).passthrough() }).strict(),
  },
  {
    name: "create_vehicle",
    operationId: "CreateVehicle",
    description: "Creates a vehicle, which is an instance of a vehicle model (model manifest).",
    schema: z
      .object({
        body: z
          .object({ vehicleName: nameSchema, modelManifestArn: arnSchema, decoderManifestArn: arnSchema })
          .passthrough(),
      })
      .strict(),
  },
  { name: "delete_campaign", operationId: "DeleteCampaign", description: "Deletes a data collection campaign.", schema: byNameSchema },
  {
    name: "delete_decoder_manifest",
    operationId: "DeleteDecoderManifest",
    description: "Deletes a decoder manifest.",
    schema: byNameSchema,
  },
  { name: "delete_fleet", operationId: "DeleteFleet", description: "Deletes a fleet.", schema: byFleetIdSchema },
  {
    name: "delete_model_manifest",
    operationId: "DeleteModelManifest",
    description: "Deletes a vehicle model (model manifest).",
    schema: byNameSchema,
  },
  {
    name: "delete_signal_catalog",
    operationId: "DeleteSignalCatalog",
    description: "Deletes a signal catalog.",
    schema: byNameSchema,
  },
  { name: "delete_vehicle", operationId: "DeleteVehicle", description: "Deletes a vehicle.", schema: byVehicleNameSchema },
  {
    name: "disassociate_vehicle_fleet",
    operationId: "DisassociateVehicleFleet",
    description: "Removes, or disassociates, a vehicle from a fleet (vehicleName + fleetId).",
    schema: z.object({ body: z.object({ vehicleName: nameSchema, fleetId: nameSchema }).passthrough() }).strict(),
  },
  { name: "get_campaign", operationId: "GetCampaign", description: "Retrieves information about a campaign.", schema: byNameSchema },
  {
    name: "get_decoder_manifest",
    operationId: "GetDecoderManifest",
    description: "Retrieves information about a decoder manifest.",
    schema: byNameSchema,
  },
  { name: "get_fleet", operationId: "GetFleet", description: "Retrieves information about a fleet.", schema: byFleetIdSchema },
  {
    name: "get_logging_options",
    operationId: "GetLoggingOptions",
    description: "Retrieves the logging options.",
    schema: operationSchema,
  },
  {
    name: "get_model_manifest",
    operationId: "GetModelManifest",
    description: "Retrieves information about a vehicle model (model manifest).",
    schema: byNameSchema,
  },
  {
    name: "get_register_account_status",
    operationId: "GetRegisterAccountStatus",
    description: "Retrieves the status of registering your account, IAM and Timestream resources.",
    schema: operationSchema,
  },
  {
    name: "get_signal_catalog",
    operationId: "GetSignalCatalog",
    description: "Retrieves information about a signal catalog.",
    schema: byNameSchema,
  },
  {
    name: "get_vehicle",
    operationId: "GetVehicle",
    description: "Retrieves information about a vehicle.",
    schema: byVehicleNameSchema,
  },
  {
    name: "get_vehicle_status",
    operationId: "GetVehicleStatus",
    description: "Retrieves the status of a vehicle with any associated campaigns (paginated).",
    schema: byVehicleNamePaginatedSchema,
    paginated: true,
  },
  {
    name: "import_decoder_manifest",
    operationId: "ImportDecoderManifest",
    description: "Creates a decoder manifest using your existing CAN DBC file from your local device.",
    schema: z
      .object({
        body: z.object({ name: nameSchema, networkFileDefinitions: z.array(jsonValueSchema) }).passthrough(),
      })
      .strict(),
  },
  {
    name: "import_signal_catalog",
    operationId: "ImportSignalCatalog",
    description: "Creates a signal catalog using your existing VSS formatted content from your local device.",
    schema: z.object({ body: z.object({ name: nameSchema }).passthrough() }).strict(),
  },
  {
    name: "list_campaigns",
    operationId: "ListCampaigns",
    description: "Lists information about created campaigns (paginated).",
    schema: operationSchema,
    paginated: true,
  },
  {
    name: "list_decoder_manifest_network_interfaces",
    operationId: "ListDecoderManifestNetworkInterfaces",
    description: "Lists the network interfaces specified in a decoder manifest (paginated).",
    schema: byNamePaginatedSchema,
    paginated: true,
  },
  {
    name: "list_decoder_manifest_signals",
    operationId: "ListDecoderManifestSignals",
    description: "Lists the signal decoders specified in a decoder manifest (paginated).",
    schema: byNamePaginatedSchema,
    paginated: true,
  },
  {
    name: "list_decoder_manifests",
    operationId: "ListDecoderManifests",
    description: "Lists decoder manifests (paginated).",
    schema: operationSchema,
    paginated: true,
  },
  {
    name: "list_fleets",
    operationId: "ListFleets",
    description: "Retrieves information for each created fleet in an account (paginated).",
    schema: operationSchema,
    paginated: true,
  },
  {
    name: "list_fleets_for_vehicle",
    operationId: "ListFleetsForVehicle",
    description: "Retrieves a list of IDs for all fleets that the vehicle is associated with (paginated).",
    schema: byVehicleNamePaginatedSchema,
    paginated: true,
  },
  {
    name: "list_model_manifest_nodes",
    operationId: "ListModelManifestNodes",
    description: "Lists information about nodes specified in a vehicle model (paginated).",
    schema: byNamePaginatedSchema,
    paginated: true,
  },
  {
    name: "list_model_manifests",
    operationId: "ListModelManifests",
    description: "Retrieves a list of vehicle models (model manifests) (paginated).",
    schema: operationSchema,
    paginated: true,
  },
  {
    name: "list_signal_catalog_nodes",
    operationId: "ListSignalCatalogNodes",
    description: "Lists information about the signals (nodes) specified in a signal catalog (paginated).",
    schema: byNamePaginatedSchema,
    paginated: true,
  },
  {
    name: "list_signal_catalogs",
    operationId: "ListSignalCatalogs",
    description: "Lists all the created signal catalogs in an account (paginated).",
    schema: operationSchema,
    paginated: true,
  },
  {
    name: "list_tags_for_resource",
    operationId: "ListTagsForResource",
    description: "Lists the tags (metadata) assigned to the resource.",
    schema: z.object({ body: z.object({ ResourceARN: arnSchema }).passthrough() }).strict(),
  },
  {
    name: "list_vehicles",
    operationId: "ListVehicles",
    description: "Retrieves a list of summaries of created vehicles (paginated).",
    schema: operationSchema,
    paginated: true,
  },
  {
    name: "list_vehicles_in_fleet",
    operationId: "ListVehiclesInFleet",
    description: "Retrieves a list of summaries of all vehicles associated with a fleet (paginated).",
    schema: byFleetIdPaginatedSchema,
    paginated: true,
  },
  {
    name: "put_logging_options",
    operationId: "PutLoggingOptions",
    description: "Creates or updates the logging option.",
    schema: z
      .object({ body: z.object({ cloudWatchLogDelivery: z.record(jsonValueSchema) }).passthrough() })
      .strict(),
  },
  {
    name: "register_account",
    operationId: "RegisterAccount",
    description: "Registers your account, IAM and Timestream resources with AWS IoT FleetWise.",
    schema: operationSchema,
  },
  {
    name: "tag_resource",
    operationId: "TagResource",
    description: "Adds to or modifies the tags of the given resource.",
    schema: z
      .object({ body: z.object({ ResourceARN: arnSchema, Tags: z.array(jsonValueSchema).max(50) }).passthrough() })
      .strict(),
  },
  {
    name: "untag_resource",
    operationId: "UntagResource",
    description: "Removes the given tags (metadata) from the resource.",
    schema: z
      .object({ body: z.object({ ResourceARN: arnSchema, TagKeys: z.array(z.string()).max(200) }).passthrough() })
      .strict(),
  },
  {
    name: "update_campaign",
    operationId: "UpdateCampaign",
    description: "Updates a campaign (action: APPROVE, SUSPEND, RESUME or UPDATE).",
    schema: z
      .object({
        body: z.object({ name: nameSchema, action: z.enum(["APPROVE", "SUSPEND", "RESUME", "UPDATE"]) }).passthrough(),
      })
      .strict(),
  },
  {
    name: "update_decoder_manifest",
    operationId: "UpdateDecoderManifest",
    description: "Updates a decoder manifest.",
    schema: byNameSchema,
  },
  {
    name: "update_fleet",
    operationId: "UpdateFleet",
    description: "Updates the description of an existing fleet.",
    schema: byFleetIdSchema,
  },
  {
    name: "update_model_manifest",
    operationId: "UpdateModelManifest",
    description: "Updates a vehicle model (model manifest).",
    schema: byNameSchema,
  },
  {
    name: "update_signal_catalog",
    operationId: "UpdateSignalCatalog",
    description: "Updates a signal catalog.",
    schema: byNameSchema,
  },
  { name: "update_vehicle", operationId: "UpdateVehicle", description: "Updates a vehicle.", schema: byVehicleNameSchema },
];

/** Every operation of this API is a JSON POST on its own `X-Amz-Target` path. */
function operationPath(operationId: string): string {
  return `/#X-Amz-Target=IoTAutobahnControlPlane.${operationId}`;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((op) => ({
    name: op.name,
    description: `${op.description} [${op.operationId}]`,
    method: "POST",
    path: operationPath(op.operationId),
    operationId: op.operationId,
    inputSchema: op.schema,
    handler: (input) =>
      run(op.schema, input, (parsed) => {
        const paginates = op.paginated === true && PAGINATED_OPERATION_IDS.includes(op.operationId);
        return client.call(op.operationId, {
          body: parsed.body,
          maxResults: paginates ? parsed.maxResults : undefined,
          nextToken: paginates ? parsed.nextToken : undefined,
        });
      }),
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
