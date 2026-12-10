import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AsyncOperationStatus,
  type OperationEntityListResult,
  type PaginatedWebServicesList,
  type PatchedWebService,
  type WebService,
  type WebServiceKeys,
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

/** Semantic MCP server exposing every operation of the Web Services API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-machinelearning-webservices-2017-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const SUB_BASE = "/subscriptions/{subscriptionId}/providers/Microsoft.MachineLearning/webServices";
const RG_BASE =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.MachineLearning/webServices";
const WS_BASE = `${RG_BASE}/{webServiceName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The Azure subscription ID.");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("Name of the resource group in which the web service is located.");

const webServiceNameSchema = z
  .string()
  .min(1)
  .max(256)
  .describe("The name of the web service.");

const regionSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The Azure region name, for example 'Southeast Asia'.");

const skipTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Continuation token for pagination.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2017-01-01).");

const noParamsSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const subscriptionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    skiptoken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const resourceGroupSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    skiptoken: skipTokenSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const webServiceSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    webServiceName: webServiceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const webServiceGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    webServiceName: webServiceNameSchema,
    region: z
      .string()
      .min(1)
      .optional()
      .describe("The region for which encrypted credential parameters are valid."),
    apiVersion: apiVersionSchema,
  })
  .strict();

const webServiceRegionSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    webServiceName: webServiceNameSchema,
    region: regionSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const blobLocationSchema = z
  .object({
    credentials: z.string().optional().describe("Access credentials for the blob, if applicable."),
    uri: z.string().min(1).describe("The URI from which the blob is accessible."),
  })
  .strict();

const keysSchema = z
  .object({
    primary: z.string().optional(),
    secondary: z.string().optional(),
  })
  .strict();

const diagnosticsSchema = z
  .object({
    expiry: z.string().optional(),
    level: z.enum(["None", "Error", "All"]),
  })
  .strict();

const serviceInputOutputSchema = z
  .object({
    description: z.string().optional(),
    properties: z
      .record(
        z
          .object({
            description: z.string().optional(),
            format: z.string().optional(),
            properties: z
              .record(
                z
                  .object({
                    enum: z.array(z.unknown()).optional(),
                    format: z.string().optional(),
                    type: z.enum(["Boolean", "Integer", "Number", "String"]),
                    "x-ms-isnullable": z.boolean().optional(),
                    "x-ms-isordered": z.boolean().optional(),
                  })
                  .strict()
              )
              .optional(),
            title: z.string().optional(),
            type: z.string(),
          })
          .strict()
      )
      .describe("Column schema per input or output."),
    title: z.string().optional(),
    type: z.string().describe("Always 'object'."),
  })
  .strict();

const webServiceParameterSchema = z
  .object({
    certificateThumbprint: z.string().optional(),
    value: z.unknown().optional(),
  })
  .strict();

const propertiesSchema = z
  .object({
    assets: z.record(z.unknown()).optional(),
    commitmentPlan: z.object({ id: z.string().min(1) }).strict().optional(),
    createdOn: z.string().optional(),
    description: z.string().optional(),
    diagnostics: diagnosticsSchema.optional(),
    exampleRequest: z
      .object({
        globalParameters: z.record(z.unknown()).optional(),
        inputs: z.record(z.array(z.array(z.unknown()))).optional(),
      })
      .strict()
      .optional(),
    exposeSampleData: z.boolean().optional(),
    input: serviceInputOutputSchema.optional(),
    keys: keysSchema.optional(),
    machineLearningWorkspace: z.object({ id: z.string().min(1) }).strict().optional(),
    modifiedOn: z.string().optional(),
    output: serviceInputOutputSchema.optional(),
    packageType: z.enum(["Graph"]).describe("Specifies the package type."),
    parameters: z.record(webServiceParameterSchema).optional(),
    payloadsInBlobStorage: z.boolean().optional(),
    payloadsLocation: blobLocationSchema.optional(),
    provisioningState: z.enum(["Unknown", "Provisioning", "Succeeded", "Failed"]).optional(),
    readOnly: z.boolean().optional(),
    realtimeConfiguration: z
      .object({ maxConcurrentCalls: z.number().int().min(4).max(200).optional() })
      .strict()
      .optional(),
    storageAccount: z
      .object({ key: z.string().optional(), name: z.string().optional() })
      .strict()
      .optional(),
    swaggerLocation: z.string().optional(),
    title: z.string().optional(),
    package: z.record(z.unknown()).optional(),
  })
  .strict();

const webServiceBodySchema = z
  .object({
    location: z.string().min(1).describe("Specifies the location of the resource."),
    tags: z.record(z.string()).optional(),
    properties: propertiesSchema,
  })
  .strict();

const patchedWebServiceBodySchema = z
  .object({
    tags: z.record(z.string()).optional(),
    properties: propertiesSchema.partial().optional(),
  })
  .strict();

const webServiceWithBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    webServiceName: webServiceNameSchema,
    body: webServiceBodySchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const webServiceWithPatchBodySchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    webServiceName: webServiceNameSchema,
    body: patchedWebServiceBodySchema,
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
        "Lists all of the available Machine Learning REST API operations from GET /providers/Microsoft.MachineLearning/operations.",
      method: "GET",
      path: "/providers/Microsoft.MachineLearning/operations",
      operationId: "Operations_List",
      inputSchema: noParamsSchema,
      handler: (input) =>
        run(noParamsSchema, input, async (parsed): Promise<OperationEntityListResult> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "web_services_list_by_subscription_id",
      description: "Gets the web services in the specified subscription.",
      method: "GET",
      path: SUB_BASE,
      operationId: "WebServices_ListBySubscriptionId",
      inputSchema: subscriptionSchema,
      handler: (input) =>
        run(subscriptionSchema, input, async (parsed): Promise<PaginatedWebServicesList> =>
          client.webServicesListBySubscriptionId(parsed.subscriptionId, parsed.skiptoken, {
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "web_services_list_by_resource_group",
      description: "Gets the web services in the specified resource group.",
      method: "GET",
      path: RG_BASE,
      operationId: "WebServices_ListByResourceGroup",
      inputSchema: resourceGroupSchema,
      handler: (input) =>
        run(resourceGroupSchema, input, async (parsed): Promise<PaginatedWebServicesList> =>
          client.webServicesListByResourceGroup(
            { subscriptionId: parsed.subscriptionId, resourceGroupName: parsed.resourceGroupName },
            parsed.skiptoken,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "web_services_remove",
      description: "Deletes the specified web service (long running operation).",
      method: "DELETE",
      path: WS_BASE,
      operationId: "WebServices_Remove",
      inputSchema: webServiceSchema,
      handler: (input) =>
        run(webServiceSchema, input, async (parsed): Promise<void> =>
          client.webServicesRemove(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              webServiceName: parsed.webServiceName,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "web_services_get",
      description:
        "Gets the Web Service Definition as specified by a subscription, resource group, and name. Storage credentials and keys are not returned; use listKeys for those.",
      method: "GET",
      path: WS_BASE,
      operationId: "WebServices_Get",
      inputSchema: webServiceGetSchema,
      handler: (input) =>
        run(webServiceGetSchema, input, async (parsed): Promise<WebService> =>
          client.webServicesGet(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              webServiceName: parsed.webServiceName,
            },
            parsed.region,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "web_services_patch",
      description: "Modifies an existing web service resource (asynchronous operation).",
      method: "PATCH",
      path: WS_BASE,
      operationId: "WebServices_Patch",
      inputSchema: webServiceWithPatchBodySchema,
      handler: (input) =>
        run(webServiceWithPatchBodySchema, input, async (parsed): Promise<WebService> =>
          client.webServicesPatch(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              webServiceName: parsed.webServiceName,
            },
            parsed.body as PatchedWebService,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "web_services_create_or_update",
      description: "Create or update a web service. This call will overwrite an existing web service.",
      method: "PUT",
      path: WS_BASE,
      operationId: "WebServices_CreateOrUpdate",
      inputSchema: webServiceWithBodySchema,
      handler: (input) =>
        run(webServiceWithBodySchema, input, async (parsed): Promise<WebService> =>
          client.webServicesCreateOrUpdate(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              webServiceName: parsed.webServiceName,
            },
            parsed.body as WebService,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "web_services_create_regional_properties",
      description:
        "Creates an encrypted credentials parameter blob for the specified region so the web service can be fetched from that region.",
      method: "POST",
      path: `${WS_BASE}/CreateRegionalBlob`,
      operationId: "WebServices_CreateRegionalProperties",
      inputSchema: webServiceRegionSchema,
      handler: (input) =>
        run(webServiceRegionSchema, input, async (parsed): Promise<AsyncOperationStatus> =>
          client.webServicesCreateRegionalProperties(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              webServiceName: parsed.webServiceName,
            },
            parsed.region,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "web_services_list_keys",
      description: "Gets the access keys for the specified web service.",
      method: "GET",
      path: `${WS_BASE}/listKeys`,
      operationId: "WebServices_ListKeys",
      inputSchema: webServiceSchema,
      handler: (input) =>
        run(webServiceSchema, input, async (parsed): Promise<WebServiceKeys> =>
          client.webServicesListKeys(
            {
              subscriptionId: parsed.subscriptionId,
              resourceGroupName: parsed.resourceGroupName,
              webServiceName: parsed.webServiceName,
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
