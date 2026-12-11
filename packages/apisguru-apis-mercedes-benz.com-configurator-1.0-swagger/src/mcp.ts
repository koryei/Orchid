import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type ComponentType,
  type ProductGroupName,
} from "./client";
import { assertBoundedInput, scrubSecrets } from "./security";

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

/** Semantic MCP server exposing every operation of the Car Configurator API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-mercedes-benz.com-configurator-1.0-swagger";
const SERVER_VERSION = "1.0";

/** Longest identifier accepted for any path or query parameter. */
const MAX_ID_LENGTH = 128;

/** Longest free-form string accepted by a tool input. */
const MAX_TEXT_LENGTH = 1024;

const idSchema = z.string().min(1).max(MAX_ID_LENGTH);

const marketIdSchema = z
  .string()
  .max(MAX_ID_LENGTH)
  .regex(/^[a-z]{2}_[A-Z]{2}$/, "marketId must look like de_DE or en_GB")
  .describe("ISO 3166 market id, e.g. de_DE or en_GB");

const fieldsSchema = z
  .array(z.string().min(1).max(MAX_ID_LENGTH))
  .max(64)
  .optional()
  .describe("Fields that should be included in the result; all fields are returned when omitted");

const productGroupsSchema = z
  .array(z.enum(["PKW", "VAN", "SMART"]))
  .max(8)
  .optional()
  .describe("Product groups to filter by: PKW, VAN or SMART");

const componentTypesSchema = z
  .array(
    z.enum([
      "WHEELS",
      "PAINTS",
      "UPHOLSTERIES",
      "TRIMS",
      "PACKAGES",
      "LINES",
      "SPECIAL_EDITION",
      "SPECIAL_EQUIPMENT",
    ])
  )
  .max(16)
  .optional()
  .describe("Component types to filter the selectables by");

const marketFields = {
  marketId: marketIdSchema,
  fields: fieldsSchema,
};

const modelFields = {
  marketId: marketIdSchema,
  modelId: idSchema.describe("Model id, e.g. 176042_002"),
  fields: fieldsSchema,
};

const configurationFields = {
  marketId: marketIdSchema,
  modelId: idSchema.describe("Model id, e.g. 176042_002"),
  configurationId: idSchema.describe("Configuration id, e.g. E-AB5-D09_L-040_P-501"),
};

const marketSchema = z.object({ ...marketFields }).strict();
const modelSchema = z.object({ ...modelFields }).strict();
const configurationSchema = z.object({ ...configurationFields }).strict();

const marketsSchema = z
  .object({
    language: z.string().min(2).max(16).optional().describe("ISO language code, e.g. de or en"),
    country: z.string().min(2).max(16).optional().describe("ISO country code, e.g. DE or CH"),
    fields: fieldsSchema,
  })
  .strict();

const bodiesSchema = z
  .object({
    ...marketFields,
    classId: idSchema.optional().describe("Class id, e.g. 176"),
    bodyId: idSchema.optional().describe("Body id, e.g. 1"),
    productGroups: productGroupsSchema,
  })
  .strict();

const classesSchema = z
  .object({
    ...marketFields,
    classId: idSchema.optional().describe("Class id, e.g. 176"),
    bodyId: idSchema.optional().describe("Body id, e.g. 1"),
    productGroups: productGroupsSchema,
  })
  .strict();

const modelsSchema = z
  .object({
    ...marketFields,
    classId: idSchema.optional().describe("Class id, e.g. 176"),
    bodyId: idSchema.optional().describe("Body id, e.g. 1"),
    baumuster4prefix: z
      .string()
      .regex(/^[0-9]{4}$/, "baumuster4prefix must be four digits")
      .optional()
      .describe("First four digits of a baumuster, e.g. 1760"),
    baumuster: idSchema.optional().describe("Full baumuster, e.g. 176042"),
    nationalSalesType: idSchema.optional().describe("National sales type, e.g. 0001"),
    productGroups: productGroupsSchema,
  })
  .strict();

const bodySchema = z.object({ ...marketFields, bodyId: idSchema.describe("Body id, e.g. 1") }).strict();

const classSchema = z.object({ ...marketFields, classId: idSchema.describe("Class id, e.g. 176") }).strict();

const detailedConfigurationSchema = z.object({ ...configurationFields, fields: fieldsSchema }).strict();

const alternativesSchema = z
  .object({
    ...configurationFields,
    componentList: z
      .string()
      .min(1)
      .max(MAX_TEXT_LENGTH)
      .describe("Component changes, e.g. +I-950_L-890,-I-953_L-696"),
    fields: fieldsSchema,
  })
  .strict();

const selectablesSchema = z
  .object({
    ...configurationFields,
    componentTypes: componentTypesSchema,
    fields: fieldsSchema,
  })
  .strict();

const vehicleImageSchema = z
  .object({
    ...configurationFields,
    perspectives: z
      .string()
      .min(1)
      .max(MAX_TEXT_LENGTH)
      .optional()
      .describe("Comma separated perspectives, e.g. EXT000,EXT010,INT1"),
    roofOpen: z.boolean().optional().describe("Request images with the roof open (cabrios only)"),
    night: z.boolean().optional().describe("Request images with a darker background and headlights on"),
  })
  .strict();

const onlineCodePostSchema = z
  .object({
    marketId: marketIdSchema,
    modelId: idSchema.describe("Model id, e.g. 222980_000"),
    configurationId: idSchema.describe("Configuration id to store"),
  })
  .strict();

const onlineCodeGetSchema = z
  .object({
    ...marketFields,
    onlineCode: idSchema.describe("Online code of a stored configuration, e.g. MQKCIHRI"),
  })
  .strict();

const componentCodeSchema = z
  .object({
    ...configurationFields,
    componentCode: idSchema.describe("Component group code, e.g. 245"),
  })
  .strict();

const SECRET_PATTERN = /(bearer\s+[A-Za-z0-9._~+/=-]+|api[-_]?key[=:\s]+[A-Za-z0-9._~+/=-]+)/gi;

function redact(message: string): string {
  return scrubSecrets(message.replace(SECRET_PATTERN, "[REDACTED]"), []);
}

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redact(raw);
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
  try {
    assertBoundedInput(input);
  } catch (error) {
    return errorResult(error);
  }
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data as z.infer<Schema>));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  const imageTool = (
    name: string,
    description: string,
    suffix: string,
    operationId: string,
    call: (params: z.infer<typeof configurationSchema>) => Promise<unknown>
  ): McpTool => ({
    name,
    description,
    method: "GET",
    path: `/markets/{marketId}/models/{modelId}/configurations/{configurationId}/${suffix}`,
    operationId,
    inputSchema: configurationSchema,
    handler: (input) => run(configurationSchema, input, async (parsed) => call(parsed)),
  });

  return [
    {
      name: "markets_get",
      description: "Get all available markets, optionally filtered by language or country (GET /markets).",
      method: "GET",
      path: "/markets",
      operationId: "marketsGET",
      inputSchema: marketsSchema,
      handler: (input) =>
        run(marketsSchema, input, async (parsed) =>
          client.marketsGet({ language: parsed.language, country: parsed.country, fields: parsed.fields })
        ),
    },
    {
      name: "market_get",
      description: "Get the market with the given marketId (GET /markets/{marketId}).",
      method: "GET",
      path: "/markets/{marketId}",
      operationId: "marketGET",
      inputSchema: marketSchema,
      handler: (input) =>
        run(marketSchema, input, async (parsed) =>
          client.marketGet({ marketId: parsed.marketId, fields: parsed.fields })
        ),
    },
    {
      name: "bodies_get",
      description: "Get all available vehicle bodies for a market (GET /markets/{marketId}/bodies).",
      method: "GET",
      path: "/markets/{marketId}/bodies",
      operationId: "bodiesGET",
      inputSchema: bodiesSchema,
      handler: (input) =>
        run(bodiesSchema, input, async (parsed) =>
          client.bodiesGet({
            marketId: parsed.marketId,
            classId: parsed.classId,
            bodyId: parsed.bodyId,
            productGroups: parsed.productGroups as readonly ProductGroupName[] | undefined,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "body_get",
      description: "Get one vehicle body for a market and bodyId (GET /markets/{marketId}/bodies/{bodyId}).",
      method: "GET",
      path: "/markets/{marketId}/bodies/{bodyId}",
      operationId: "bodyGET",
      inputSchema: bodySchema,
      handler: (input) =>
        run(bodySchema, input, async (parsed) =>
          client.bodyGet({ marketId: parsed.marketId, bodyId: parsed.bodyId, fields: parsed.fields })
        ),
    },
    {
      name: "classes_get",
      description: "Get all available vehicle classes for a market (GET /markets/{marketId}/classes).",
      method: "GET",
      path: "/markets/{marketId}/classes",
      operationId: "classesGET",
      inputSchema: classesSchema,
      handler: (input) =>
        run(classesSchema, input, async (parsed) =>
          client.classesGet({
            marketId: parsed.marketId,
            classId: parsed.classId,
            bodyId: parsed.bodyId,
            productGroups: parsed.productGroups as readonly ProductGroupName[] | undefined,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "class_get",
      description: "Get one vehicle class for a market and classId (GET /markets/{marketId}/classes/{classId}).",
      method: "GET",
      path: "/markets/{marketId}/classes/{classId}",
      operationId: "classGET",
      inputSchema: classSchema,
      handler: (input) =>
        run(classSchema, input, async (parsed) =>
          client.classGet({ marketId: parsed.marketId, classId: parsed.classId, fields: parsed.fields })
        ),
    },
    {
      name: "models_get",
      description: "Get all available vehicle models for a market (GET /markets/{marketId}/models).",
      method: "GET",
      path: "/markets/{marketId}/models",
      operationId: "modelsGET",
      inputSchema: modelsSchema,
      handler: (input) =>
        run(modelsSchema, input, async (parsed) =>
          client.modelsGet({
            marketId: parsed.marketId,
            classId: parsed.classId,
            bodyId: parsed.bodyId,
            baumuster4prefix: parsed.baumuster4prefix,
            baumuster: parsed.baumuster,
            nationalSalesType: parsed.nationalSalesType,
            productGroups: parsed.productGroups as readonly ProductGroupName[] | undefined,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "model_get",
      description: "Get one vehicle model for a market and modelId (GET /markets/{marketId}/models/{modelId}).",
      method: "GET",
      path: "/markets/{marketId}/models/{modelId}",
      operationId: "modelGET",
      inputSchema: modelSchema,
      handler: (input) =>
        run(modelSchema, input, async (parsed) =>
          client.modelGet({ marketId: parsed.marketId, modelId: parsed.modelId, fields: parsed.fields })
        ),
    },
    {
      name: "model_configurations_get",
      description:
        "Get the initial configuration for a market and model (GET /markets/{marketId}/models/{modelId}/configurations/initial).",
      method: "GET",
      path: "/markets/{marketId}/models/{modelId}/configurations/initial",
      operationId: "modelConfigurationsGET",
      inputSchema: modelSchema,
      handler: (input) =>
        run(modelSchema, input, async (parsed) =>
          client.modelConfigurationsGet({
            marketId: parsed.marketId,
            modelId: parsed.modelId,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "model_configuration_get",
      description:
        "Get one configuration (GET /markets/{marketId}/models/{modelId}/configurations/{configurationId}).",
      method: "GET",
      path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}",
      operationId: "modelConfigurationGET",
      inputSchema: detailedConfigurationSchema,
      handler: (input) =>
        run(detailedConfigurationSchema, input, async (parsed) =>
          client.modelConfigurationGet({
            marketId: parsed.marketId,
            modelId: parsed.modelId,
            configurationId: parsed.configurationId,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "model_configuration_alternatives_get",
      description:
        "Get alternatives after applying a component list (GET .../configurations/{configurationId}/alternatives/{componentList}).",
      method: "GET",
      path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/alternatives/{componentList}",
      operationId: "modelConfigurationAlternativesGET",
      inputSchema: alternativesSchema,
      handler: (input) =>
        run(alternativesSchema, input, async (parsed) =>
          client.modelConfigurationAlternativesGet({
            marketId: parsed.marketId,
            modelId: parsed.modelId,
            configurationId: parsed.configurationId,
            componentList: parsed.componentList,
            fields: parsed.fields,
          })
        ),
    },
    imageTool(
      "image_components_get",
      "Get images of all configured components (GET .../images/components).",
      "images/components",
      "imageComponentsGET",
      (params) => client.imageComponentsGet(params)
    ),
    imageTool(
      "image_components_engine_get",
      "Get the engine image (GET .../images/components/engine).",
      "images/components/engine",
      "imageComponentsEngineGET",
      (params) => client.imageComponentsEngineGet(params)
    ),
    imageTool(
      "image_components_equipments_get",
      "Get all equipment images (GET .../images/components/equipments).",
      "images/components/equipments",
      "imageComponentsEquipmentsGET",
      (params) => client.imageComponentsEquipmentsGet(params)
    ),
    {
      name: "image_components_equipments_by_code_get",
      description:
        "Get the equipment image for one component code (GET .../images/components/equipments/{componentCode}).",
      method: "GET",
      path:
        "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/components/equipments/{componentCode}",
      operationId: "imageComponentsEquipmentsByCodeGET",
      inputSchema: componentCodeSchema,
      handler: (input) =>
        run(componentCodeSchema, input, async (parsed) =>
          client.imageComponentsEquipmentsByCodeGet({
            marketId: parsed.marketId,
            modelId: parsed.modelId,
            configurationId: parsed.configurationId,
            componentCode: parsed.componentCode,
          })
        ),
    },
    imageTool(
      "image_components_paint_get",
      "Get the paint images (GET .../images/components/paint).",
      "images/components/paint",
      "imageComponentsPaintGET",
      (params) => client.imageComponentsPaintGet(params)
    ),
    imageTool(
      "image_components_rim_get",
      "Get the rim image (GET .../images/components/rim).",
      "images/components/rim",
      "imageComponentsRimGET",
      (params) => client.imageComponentsRimGet(params)
    ),
    imageTool(
      "image_components_trim_get",
      "Get the trim image (GET .../images/components/trim).",
      "images/components/trim",
      "imageComponentsTrimGET",
      (params) => client.imageComponentsTrimGet(params)
    ),
    imageTool(
      "image_components_upholstery_get",
      "Get the upholstery images (GET .../images/components/upholstery).",
      "images/components/upholstery",
      "imageComponentsUpholsteryGET",
      (params) => client.imageComponentsUpholsteryGet(params)
    ),
    {
      name: "image_vehicle_get",
      description: "Get vehicle images for the requested perspectives (GET .../images/vehicle).",
      method: "GET",
      path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/images/vehicle",
      operationId: "imageVehicleGET",
      inputSchema: vehicleImageSchema,
      handler: (input) =>
        run(vehicleImageSchema, input, async (parsed) =>
          client.imageVehicleGet({
            marketId: parsed.marketId,
            modelId: parsed.modelId,
            configurationId: parsed.configurationId,
            perspectives: parsed.perspectives,
            roofOpen: parsed.roofOpen,
            night: parsed.night,
          })
        ),
    },
    {
      name: "model_configuration_selectables_get",
      description:
        "Get the selectable components of a configuration (GET .../configurations/{configurationId}/selectables).",
      method: "GET",
      path: "/markets/{marketId}/models/{modelId}/configurations/{configurationId}/selectables",
      operationId: "modelConfigurationSelectablesGET",
      inputSchema: selectablesSchema,
      handler: (input) =>
        run(selectablesSchema, input, async (parsed) =>
          client.modelConfigurationSelectablesGet({
            marketId: parsed.marketId,
            modelId: parsed.modelId,
            configurationId: parsed.configurationId,
            componentTypes: parsed.componentTypes as readonly ComponentType[] | undefined,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "online_code_post",
      description: "Store a configuration and receive its online code (POST /markets/{marketId}/onlinecode).",
      method: "POST",
      path: "/markets/{marketId}/onlinecode",
      operationId: "onlineCodePOST",
      inputSchema: onlineCodePostSchema,
      handler: (input) =>
        run(onlineCodePostSchema, input, async (parsed) =>
          client.onlineCodePost({
            marketId: parsed.marketId,
            body: { modelId: parsed.modelId, configurationId: parsed.configurationId },
          })
        ),
    },
    {
      name: "online_code_get",
      description: "Load a stored configuration by online code (GET /markets/{marketId}/onlinecode/{onlineCode}).",
      method: "GET",
      path: "/markets/{marketId}/onlinecode/{onlineCode}",
      operationId: "onlineCodeGET",
      inputSchema: onlineCodeGetSchema,
      handler: (input) =>
        run(onlineCodeGetSchema, input, async (parsed) =>
          client.onlineCodeGet({
            marketId: parsed.marketId,
            onlineCode: parsed.onlineCode,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "product_groups_get",
      description: "Get the active product groups of a market (GET /markets/{marketId}/productgroups).",
      method: "GET",
      path: "/markets/{marketId}/productgroups",
      operationId: "productGroupsGET",
      inputSchema: marketSchema,
      handler: (input) =>
        run(marketSchema, input, async (parsed) =>
          client.productGroupsGet({ marketId: parsed.marketId, fields: parsed.fields })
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
