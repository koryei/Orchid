import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type JsonValue,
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

/** Summary entry returned by {@link McpServer.listTools}. */
export interface McpToolInfo {
  readonly name: string;
  readonly description: string;
  readonly inputSchema: z.ZodTypeAny;
}

/** Semantic MCP server exposing every operation of the Cambase.io API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-cambase.io-1.0-swagger";
const SERVER_VERSION = "1.0.0";

function opt(description: string): z.ZodOptional<z.ZodString> {
  return z.string().optional().describe(description);
}

const idSchema = z
  .union([z.number().int(), z.string().min(1)])
  .describe("Resource identifier used in the {id} path segment");

const pageSchema = z.number().int().min(1).optional().describe("Page number");
const orderSchema = z.string().min(1).optional().describe("Sort order");

const listSchema = z
  .object({ page: pageSchema, order: orderSchema })
  .strict()
  .describe("Pagination parameters");

const modelAttributes = {
  "model[model]": opt("Model"),
  "model[shape]": opt("Shape"),
  "model[resolution]": opt("Resolution"),
  "model[onvif]": opt("ONVIF"),
  "model[psia]": opt("PSIA"),
  "model[ptz]": opt("PTZ"),
  "model[infrared]": opt("Infrared"),
  "model[varifocal]": opt("Varifocal"),
  "model[sd_card]": opt("SD Card"),
  "model[upnp]": opt("UPnP"),
  "model[audio_in]": opt("Audio In"),
  "model[audio_out]": opt("Audio Out"),
  "model[default_username]": opt("Default Username"),
  "model[default_password]": opt("Default Password"),
  "model[jpeg_url]": opt("JPEG URL"),
  "model[h264_url]": opt("H264 URL"),
  "model[mjpeg_url]": opt("MJPEG URL"),
};

const modelCreateSchema = z
  .object({
    vendor_id: z.string().min(1).describe("Vendor ID"),
    ...modelAttributes,
    "model[model]": z.string().min(1).describe("Model"),
  })
  .strict();

const modelUpdateSchema = z
  .object({
    vendor_id: z.string().min(1).describe("Vendor ID"),
    ...modelAttributes,
  })
  .strict();

const modelSearchSchema = z
  .object({
    page: pageSchema,
    "q[model_cont]": opt("Model"),
    "q[manufacturer_name_cont]": opt("Vendor"),
    "q[shape_eq]": opt("Shape"),
    "q[resolution_eq]": opt("Resolution"),
    "q[onvif_true]": opt("ONVIF"),
    "q[psia_true]": opt("PSIA"),
    "q[ptz_true]": opt("PTZ"),
    "q[infrared_true]": opt("Infrared"),
    "q[varifocal_true]": opt("Varifocal"),
    "q[sd_card_true]": opt("SD Card"),
    "q[upnp_true]": opt("UPnP"),
    "q[audio_in_true]": opt("Audio In"),
    "q[audio_out_true]": opt("Audio Out"),
  })
  .strict();

const recorderAttributes = {
  "recorder[model]": opt("Model"),
  "recorder[name]": opt("Name"),
  "recorder[recorder_type]": opt("Type"),
  "recorder[resolution]": opt("Resolution"),
  "recorder[onvif]": opt("ONVIF"),
  "recorder[psia]": opt("PSIA"),
  "recorder[ptz]": opt("PTZ"),
  "recorder[discontinued]": opt("Discontinued"),
  "recorder[support_3rdparty]": opt("3rd party Camera Support"),
  "recorder[sd_card]": opt("SD Card"),
  "recorder[upnp]": opt("UPnP"),
  "recorder[hot_swap]": opt("Hot Swap"),
  "recorder[hdmi]": opt("HDMI Support"),
  "recorder[digital_io]": opt("Digital I/O"),
  "recorder[audio_in]": opt("Audio In"),
  "recorder[audio_out]": opt("Audio Out"),
  "recorder[input_channels]": opt("Input Channels"),
  "recorder[playback_channels]": opt("Playback Channels"),
  "recorder[usb]": opt("USB Ports"),
  "recorder[sdhc]": opt("SD Card (GB)"),
  "recorder[mobile_access]": opt("Mobile Access"),
  "recorder[alarms]": opt("Alarms"),
  "recorder[raid_support]": opt("Raid Support"),
  "recorder[storage]": opt("Internal Storage"),
  "recorder[additional_information]": opt("Additional Information"),
  "recorder[default_username]": opt("Default Username"),
  "recorder[default_password]": opt("Default Password"),
  "recorder[jpeg_url]": opt("JPEG URL"),
  "recorder[h264_url]": opt("H264 URL"),
  "recorder[mjpeg_url]": opt("MJPEG URL"),
  "recorder[official_url]": opt("Official URL"),
};

const recorderCreateSchema = z
  .object({
    vendor_id: z.string().min(1).describe("Vendor ID"),
    ...recorderAttributes,
    "recorder[model]": z.string().min(1).describe("Model"),
    "recorder[name]": z.string().min(1).describe("Name"),
    "recorder[recorder_type]": z.string().min(1).describe("Type"),
  })
  .strict();

const recorderUpdateSchema = z
  .object({
    vendor_id: z.string().min(1).optional().describe("Vendor ID"),
    ...recorderAttributes,
  })
  .strict();

const recorderSearchSchema = z
  .object({
    page: pageSchema,
    "q[model_cont]": opt("Model"),
    "q[vendor_name_cont]": opt("Vendor"),
    "q[sdhc_eq]": opt("SD Card (GB)"),
    "q[type_eq]": opt("Type"),
    "q[resolution_eq]": opt("Resolution"),
    "q[input_channels_eq]": opt("Input Channels"),
    "q[playback_channels_eq]": opt("Playback Channels"),
    "q[onvif_true]": opt("ONVIF"),
    "q[psia_true]": opt("PSIA"),
    "q[ptz_true]": opt("PTZ"),
    "q[sd_card_true]": opt("SD Card"),
    "q[upnp_true]": opt("UPnP"),
    "q[audio_in_true]": opt("Audio In"),
    "q[audio_out_true]": opt("Audio Out"),
    "q[hdmi_true]": opt("HDMI Support"),
    "q[hot_swap_true]": opt("Hot Swap"),
    "q[support_3rdparty_true]": opt("3rd party Camera Support"),
    "q[digital_io_true]": opt("Digital I/O"),
  })
  .strict();

const vendorCreateSchema = z
  .object({
    "vendor[name]": z.string().min(1).describe("Name"),
    "vendor[info]": opt("Info."),
    "vendor[url]": opt("Website"),
    "vendor[mac]": opt("MAC"),
  })
  .strict();

const vendorUpdateSchema = z
  .object({
    "vendor[name]": opt("Name"),
    "vendor[info]": opt("Info."),
    "vendor[url]": opt("Website"),
    "vendor[mac]": opt("MAC"),
  })
  .strict();

const vendorShowSchema = z
  .object({ id: idSchema, order: orderSchema })
  .strict()
  .describe("Vendor lookup parameters");

const idSchemaOnly = z.object({ id: idSchema }).strict();

const modelUpdateArgs = z
  .object({ id: idSchema, ...modelUpdateSchema.shape })
  .strict();

const recorderUpdateArgs = z
  .object({ id: idSchema, ...recorderUpdateSchema.shape })
  .strict();

const vendorUpdateArgs = z
  .object({ id: idSchema, ...vendorUpdateSchema.shape })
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`)
      .join("; ");
    return errorResult(new Error(`Invalid input: ${details}`));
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
      name: "list_models",
      description: "Fetches all Models (GET /api/v1/models.json).",
      method: "GET",
      path: "/api/v1/models.json",
      operationId: "Api::V1::Models#index",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (q): Promise<JsonValue> => client.listModels(q)),
    },
    {
      name: "create_model",
      description: "Creates a new Model (POST /api/v1/models.json).",
      method: "POST",
      path: "/api/v1/models.json",
      operationId: "Api::V1::Models#create",
      inputSchema: modelCreateSchema,
      handler: (input) =>
        run(modelCreateSchema, input, (body): Promise<JsonValue> => client.createModel(body)),
    },
    {
      name: "search_models",
      description: "Searches all Models (GET /api/v1/models/search.json).",
      method: "GET",
      path: "/api/v1/models/search.json",
      operationId: "Api::V1::Models#search",
      inputSchema: modelSearchSchema,
      handler: (input) =>
        run(modelSearchSchema, input, (q): Promise<JsonValue> => client.searchModels(q)),
    },
    {
      name: "get_model",
      description: "Fetches a single Model (GET /api/v1/models/{id}.json).",
      method: "GET",
      path: "/api/v1/models/{id}.json",
      operationId: "Api::V1::Models#show",
      inputSchema: idSchemaOnly,
      handler: (input) =>
        run(idSchemaOnly, input, ({ id }): Promise<JsonValue> => client.getModel(id)),
    },
    {
      name: "update_model",
      description: "Updates an existing Model (PATCH /api/v1/models/{id}.json).",
      method: "PATCH",
      path: "/api/v1/models/{id}.json",
      operationId: "Api::V1::Models#update",
      inputSchema: modelUpdateArgs,
      handler: (input) =>
        run(modelUpdateArgs, input, ({ id, ...body }): Promise<JsonValue> =>
          client.updateModel(id, body)
        ),
    },
    {
      name: "replace_model",
      description: "Updates an existing Model (PUT /api/v1/models/{id}.json).",
      method: "PUT",
      path: "/api/v1/models/{id}.json",
      operationId: "Api::V1::Models#replace",
      inputSchema: modelUpdateArgs,
      handler: (input) =>
        run(modelUpdateArgs, input, ({ id, ...body }): Promise<JsonValue> =>
          client.replaceModel(id, body)
        ),
    },
    {
      name: "list_recorders",
      description: "Fetches all Recorders (GET /api/v1/recorders.json).",
      method: "GET",
      path: "/api/v1/recorders.json",
      operationId: "Api::V1::Recorders#index",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (q): Promise<JsonValue> => client.listRecorders(q)),
    },
    {
      name: "create_recorder",
      description: "Creates a new Recorder (POST /api/v1/recorders.json).",
      method: "POST",
      path: "/api/v1/recorders.json",
      operationId: "Api::V1::Recorders#create",
      inputSchema: recorderCreateSchema,
      handler: (input) =>
        run(recorderCreateSchema, input, (body): Promise<JsonValue> => client.createRecorder(body)),
    },
    {
      name: "search_recorders",
      description: "Searches all Recorders (GET /api/v1/recorders/search.json).",
      method: "GET",
      path: "/api/v1/recorders/search.json",
      operationId: "Api::V1::Recorders#search",
      inputSchema: recorderSearchSchema,
      handler: (input) =>
        run(recorderSearchSchema, input, (q): Promise<JsonValue> => client.searchRecorders(q)),
    },
    {
      name: "get_recorder",
      description: "Fetches a single Recorder (GET /api/v1/recorders/{id}.json).",
      method: "GET",
      path: "/api/v1/recorders/{id}.json",
      operationId: "Api::V1::Recorders#show",
      inputSchema: idSchemaOnly,
      handler: (input) =>
        run(idSchemaOnly, input, ({ id }): Promise<JsonValue> => client.getRecorder(id)),
    },
    {
      name: "update_recorder",
      description: "Updates an existing Recorder (PATCH /api/v1/recorders/{id}.json).",
      method: "PATCH",
      path: "/api/v1/recorders/{id}.json",
      operationId: "Api::V1::Recorders#update",
      inputSchema: recorderUpdateArgs,
      handler: (input) =>
        run(recorderUpdateArgs, input, ({ id, ...body }): Promise<JsonValue> =>
          client.updateRecorder(id, body)
        ),
    },
    {
      name: "replace_recorder",
      description: "Updates an existing Recorder (PUT /api/v1/recorders/{id}.json).",
      method: "PUT",
      path: "/api/v1/recorders/{id}.json",
      operationId: "Api::V1::Recorders#replace",
      inputSchema: recorderUpdateArgs,
      handler: (input) =>
        run(recorderUpdateArgs, input, ({ id, ...body }): Promise<JsonValue> =>
          client.replaceRecorder(id, body)
        ),
    },
    {
      name: "list_vendors",
      description: "Fetches all Vendors (GET /api/v1/vendors.json).",
      method: "GET",
      path: "/api/v1/vendors.json",
      operationId: "Api::V1::Vendors#index",
      inputSchema: listSchema,
      handler: (input) => run(listSchema, input, (q): Promise<JsonValue> => client.listVendors(q)),
    },
    {
      name: "create_vendor",
      description: "Creates a new Vendor (POST /api/v1/vendors.json).",
      method: "POST",
      path: "/api/v1/vendors.json",
      operationId: "Api::V1::Vendors#create",
      inputSchema: vendorCreateSchema,
      handler: (input) =>
        run(vendorCreateSchema, input, (body): Promise<JsonValue> => client.createVendor(body)),
    },
    {
      name: "get_vendor",
      description: "Fetches a single Vendor (GET /api/v1/vendors/{id}.json).",
      method: "GET",
      path: "/api/v1/vendors/{id}.json",
      operationId: "Api::V1::Vendors#show",
      inputSchema: vendorShowSchema,
      handler: (input) =>
        run(vendorShowSchema, input, ({ id, order }): Promise<JsonValue> =>
          client.getVendor(id, { order })
        ),
    },
    {
      name: "update_vendor",
      description: "Updates an existing Vendor (PATCH /api/v1/vendors/{id}.json).",
      method: "PATCH",
      path: "/api/v1/vendors/{id}.json",
      operationId: "Api::V1::Vendors#update",
      inputSchema: vendorUpdateArgs,
      handler: (input) =>
        run(vendorUpdateArgs, input, ({ id, ...body }): Promise<JsonValue> =>
          client.updateVendor(id, body)
        ),
    },
    {
      name: "replace_vendor",
      description: "Updates an existing Vendor (PUT /api/v1/vendors/{id}.json).",
      method: "PUT",
      path: "/api/v1/vendors/{id}.json",
      operationId: "Api::V1::Vendors#replace",
      inputSchema: vendorUpdateArgs,
      handler: (input) =>
        run(vendorUpdateArgs, input, ({ id, ...body }): Promise<JsonValue> =>
          client.replaceVendor(id, body)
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

export type { ClientOptions, JsonValue };
