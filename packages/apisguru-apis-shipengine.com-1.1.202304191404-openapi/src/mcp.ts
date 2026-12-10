import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonBody,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of the ShipEngine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-shipengine.com-1.1.202304191404-openapi";
const SERVER_VERSION = "0.0.1";

const queryValueSchema = z.union([
  z.string(),
  z.number(),
  z.boolean(),
  z.array(z.union([z.string(), z.number()])),
]);

const bodySchema = z.union([z.record(z.unknown()), z.array(z.unknown())]);

function pathParams(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined) {
      names.push(name);
    }
  }
  return names;
}

function buildSchema(template: string): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  const names = pathParams(template);
  if (names.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of names) {
      pathShape[name] = z.string().min(1).describe(`Path parameter ${name}`);
    }
    shape.path = z.object(pathShape).strict().describe("Path parameters for the URL template");
  }
  shape.query = z.record(queryValueSchema).optional().describe("Query string parameters");
  shape.body = bodySchema.optional().describe("JSON request body");
  return z.object(shape).strict();
}

interface OperationDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
}

const OPERATIONS: readonly OperationDef[] = [
  { operationId: "list_account_settings", method: "GET", path: "/v1/account/settings" },
  { operationId: "list_account_images", method: "GET", path: "/v1/account/settings/images" },
  { operationId: "create_account_image", method: "POST", path: "/v1/account/settings/images" },
  { operationId: "delete_account_image_by_id", method: "DELETE", path: "/v1/account/settings/images/{label_image_id}" },
  { operationId: "get_account_settings_images_by_id", method: "GET", path: "/v1/account/settings/images/{label_image_id}" },
  { operationId: "update_account_settings_images_by_id", method: "PUT", path: "/v1/account/settings/images/{label_image_id}" },
  { operationId: "parse_address", method: "PUT", path: "/v1/addresses/recognize" },
  { operationId: "validate_address", method: "POST", path: "/v1/addresses/validate" },
  { operationId: "list_batches", method: "GET", path: "/v1/batches" },
  { operationId: "create_batch", method: "POST", path: "/v1/batches" },
  { operationId: "get_batch_by_external_id", method: "GET", path: "/v1/batches/external_batch_id/{external_batch_id}" },
  { operationId: "delete_batch", method: "DELETE", path: "/v1/batches/{batch_id}" },
  { operationId: "get_batch_by_id", method: "GET", path: "/v1/batches/{batch_id}" },
  { operationId: "update_batch", method: "PUT", path: "/v1/batches/{batch_id}" },
  { operationId: "add_to_batch", method: "POST", path: "/v1/batches/{batch_id}/add" },
  { operationId: "list_batch_errors", method: "GET", path: "/v1/batches/{batch_id}/errors" },
  { operationId: "process_batch", method: "POST", path: "/v1/batches/{batch_id}/process/labels" },
  { operationId: "remove_from_batch", method: "POST", path: "/v1/batches/{batch_id}/remove" },
  { operationId: "list_carriers", method: "GET", path: "/v1/carriers" },
  { operationId: "get_carrier_by_id", method: "GET", path: "/v1/carriers/{carrier_id}" },
  { operationId: "add_funds_to_carrier", method: "PUT", path: "/v1/carriers/{carrier_id}/add_funds" },
  { operationId: "get_carrier_options", method: "GET", path: "/v1/carriers/{carrier_id}/options" },
  { operationId: "list_carrier_package_types", method: "GET", path: "/v1/carriers/{carrier_id}/packages" },
  { operationId: "list_carrier_services", method: "GET", path: "/v1/carriers/{carrier_id}/services" },
  { operationId: "connect_carrier", method: "POST", path: "/v1/connections/carriers/{carrier_name}" },
  { operationId: "disconnect_carrier", method: "DELETE", path: "/v1/connections/carriers/{carrier_name}/{carrier_id}" },
  { operationId: "get_carrier_settings", method: "GET", path: "/v1/connections/carriers/{carrier_name}/{carrier_id}/settings" },
  { operationId: "update_carrier_settings", method: "PUT", path: "/v1/connections/carriers/{carrier_name}/{carrier_id}/settings" },
  { operationId: "disconnect_insurer", method: "DELETE", path: "/v1/connections/insurance/shipsurance" },
  { operationId: "connect_insurer", method: "POST", path: "/v1/connections/insurance/shipsurance" },
  { operationId: "download_file", method: "GET", path: "/v1/downloads/{dir}/{subdir}/{filename}" },
  { operationId: "list_webhooks", method: "GET", path: "/v1/environment/webhooks" },
  { operationId: "create_webhook", method: "POST", path: "/v1/environment/webhooks" },
  { operationId: "delete_webhook", method: "DELETE", path: "/v1/environment/webhooks/{webhook_id}" },
  { operationId: "get_webhook_by_id", method: "GET", path: "/v1/environment/webhooks/{webhook_id}" },
  { operationId: "update_webhook", method: "PUT", path: "/v1/environment/webhooks/{webhook_id}" },
  { operationId: "add_funds_to_insurance", method: "PATCH", path: "/v1/insurance/shipsurance/add_funds" },
  { operationId: "get_insurance_balance", method: "GET", path: "/v1/insurance/shipsurance/balance" },
  { operationId: "list_labels", method: "GET", path: "/v1/labels" },
  { operationId: "create_label", method: "POST", path: "/v1/labels" },
  { operationId: "get_label_by_external_shipment_id", method: "GET", path: "/v1/labels/external_shipment_id/{external_shipment_id}" },
  { operationId: "create_label_from_rate", method: "POST", path: "/v1/labels/rates/{rate_id}" },
  { operationId: "create_label_from_shipment", method: "POST", path: "/v1/labels/shipment/{shipment_id}" },
  { operationId: "get_label_by_id", method: "GET", path: "/v1/labels/{label_id}" },
  { operationId: "create_return_label", method: "POST", path: "/v1/labels/{label_id}/return" },
  { operationId: "get_tracking_log_from_label", method: "GET", path: "/v1/labels/{label_id}/track" },
  { operationId: "void_label", method: "PUT", path: "/v1/labels/{label_id}/void" },
  { operationId: "list_manifests", method: "GET", path: "/v1/manifests" },
  { operationId: "create_manifest", method: "POST", path: "/v1/manifests" },
  { operationId: "get_manifest_request_by_id", method: "GET", path: "/v1/manifests/requests/{manifest_request_id}" },
  { operationId: "get_manifest_by_id", method: "GET", path: "/v1/manifests/{manifest_id}" },
  { operationId: "list_package_types", method: "GET", path: "/v1/packages" },
  { operationId: "create_package_type", method: "POST", path: "/v1/packages" },
  { operationId: "delete_package_type", method: "DELETE", path: "/v1/packages/{package_id}" },
  { operationId: "get_package_type_by_id", method: "GET", path: "/v1/packages/{package_id}" },
  { operationId: "update_package_type", method: "PUT", path: "/v1/packages/{package_id}" },
  { operationId: "list_scheduled_pickups", method: "GET", path: "/v1/pickups" },
  { operationId: "schedule_pickup", method: "POST", path: "/v1/pickups" },
  { operationId: "delete_scheduled_pickup", method: "DELETE", path: "/v1/pickups/{pickup_id}" },
  { operationId: "get_pickup_by_id", method: "GET", path: "/v1/pickups/{pickup_id}" },
  { operationId: "calculate_rates", method: "POST", path: "/v1/rates" },
  { operationId: "compare_bulk_rates", method: "POST", path: "/v1/rates/bulk" },
  { operationId: "estimate_rates", method: "POST", path: "/v1/rates/estimate" },
  { operationId: "get_rate_by_id", method: "GET", path: "/v1/rates/{rate_id}" },
  { operationId: "service_points_list", method: "POST", path: "/v1/service_points/list" },
  { operationId: "service_points_get_by_id", method: "GET", path: "/v1/service_points/{carrier_code}/{country_code}/{service_point_id}" },
  { operationId: "list_shipments", method: "GET", path: "/v1/shipments" },
  { operationId: "create_shipments", method: "POST", path: "/v1/shipments" },
  { operationId: "get_shipment_by_external_id", method: "GET", path: "/v1/shipments/external_shipment_id/{external_shipment_id}" },
  { operationId: "parse_shipment", method: "PUT", path: "/v1/shipments/recognize" },
  { operationId: "get_shipment_by_id", method: "GET", path: "/v1/shipments/{shipment_id}" },
  { operationId: "update_shipment", method: "PUT", path: "/v1/shipments/{shipment_id}" },
  { operationId: "cancel_shipments", method: "PUT", path: "/v1/shipments/{shipment_id}/cancel" },
  { operationId: "list_shipment_rates", method: "GET", path: "/v1/shipments/{shipment_id}/rates" },
  { operationId: "untag_shipment", method: "DELETE", path: "/v1/shipments/{shipment_id}/tags/{tag_name}" },
  { operationId: "tag_shipment", method: "POST", path: "/v1/shipments/{shipment_id}/tags/{tag_name}" },
  { operationId: "list_tags", method: "GET", path: "/v1/tags" },
  { operationId: "delete_tag", method: "DELETE", path: "/v1/tags/{tag_name}" },
  { operationId: "create_tag", method: "POST", path: "/v1/tags/{tag_name}" },
  { operationId: "rename_tag", method: "PUT", path: "/v1/tags/{tag_name}/{new_tag_name}" },
  { operationId: "tokens_get_ephemeral_token", method: "POST", path: "/v1/tokens/ephemeral" },
  { operationId: "get_tracking_log", method: "GET", path: "/v1/tracking" },
  { operationId: "start_tracking", method: "POST", path: "/v1/tracking/start" },
  { operationId: "stop_tracking", method: "POST", path: "/v1/tracking/stop" },
  { operationId: "list_warehouses", method: "GET", path: "/v1/warehouses" },
  { operationId: "create_warehouse", method: "POST", path: "/v1/warehouses" },
  { operationId: "delete_warehouse", method: "DELETE", path: "/v1/warehouses/{warehouse_id}" },
  { operationId: "get_warehouse_by_id", method: "GET", path: "/v1/warehouses/{warehouse_id}" },
  { operationId: "update_warehouse", method: "PUT", path: "/v1/warehouses/{warehouse_id}" },
  { operationId: "update_warehouse_settings", method: "PUT", path: "/v1/warehouses/{warehouse_id}/settings" },
];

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

interface ParsedInput {
  readonly path?: Record<string, string> | undefined;
  readonly query?: Record<string, QueryValue> | undefined;
  readonly body?: JsonBody | undefined;
}

function toOperationInput(parsed: ParsedInput): {
  path: Record<string, string | number>;
  query: Record<string, QueryValue>;
  body: JsonBody | undefined;
} {
  return {
    path: { ...(parsed.path ?? {}) },
    query: { ...(parsed.query ?? {}) },
    body: parsed.body,
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return OPERATIONS.map((operation): McpTool => {
    const schema = buildSchema(operation.path);
    const name = operation.operationId;
    return {
      name,
      description: `${operation.method} ${operation.path} — ShipEngine ${operation.operationId.replace(/_/g, " ")}.`,
      method: operation.method,
      path: operation.path,
      operationId: operation.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const result = schema.safeParse(input);
        if (!result.success) {
          return errorResult(new Error(result.error.issues.map((issue) => issue.message).join("; ")));
        }
        const parsed = result.data as ParsedInput;
        try {
          const payload = await client.request<unknown>(operation.method, operation.path, toOperationInput(parsed));
          return textResult(payload);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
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
      const tool = byName.get(name);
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
