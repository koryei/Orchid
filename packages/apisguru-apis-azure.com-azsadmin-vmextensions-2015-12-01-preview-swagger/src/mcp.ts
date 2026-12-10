import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type VMExtension,
  type VMExtensionList,
  type VMExtensionParameters,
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

/** Semantic MCP server exposing every operation of the VM Extensions API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly McpToolInfo[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-vmextensions-2015-12-01-preview-swagger";
const SERVER_VERSION = "2015.12.1";

const apiVersionSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}(-preview)?$/)
  .optional()
  .describe("Client API version, e.g. 2015-12-01-preview");

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Azure subscription.");

const locationSchema = z.string().min(1).describe("Location of the resource, e.g. local");

const publisherSchema = z.string().min(1).describe("Name of the publisher, e.g. Microsoft");

const typeSchema = z.string().min(1).describe("Type of extension, e.g. MicroExtension");

const versionSchema = z.string().min(1).describe("The version of the resource, e.g. 0.2.0");

const azureBlobSchema = z
  .object({
    uri: z.string().optional().describe("URI to Azure or AzureStack blob."),
  })
  .strict();

const vmExtensionPropertiesSchema = z
  .object({
    computeRole: z.string().optional().describe("Compute role"),
    isSystemExtension: z.boolean().optional().describe("Indicates if the extension is for the system."),
    provisioningState: z
      .enum(["Creating", "Failed", "Succeeded", "Canceled"])
      .optional()
      .describe("The provisioning state of the resource."),
    sourceBlob: azureBlobSchema.optional(),
    supportMultipleExtensions: z.boolean().optional().describe("True if supports multiple extensions."),
    vmOsType: z.enum(["Unknown", "Windows", "Linux"]).optional().describe("Operating system type."),
    vmScaleSetEnabled: z
      .boolean()
      .optional()
      .describe("Value indicating whether the extension is enabled for virtual machine scale set support."),
  })
  .strict();

const vmExtensionParametersSchema = z
  .object({
    properties: vmExtensionPropertiesSchema.optional(),
  })
  .strict()
  .describe("Parameters used to create a new Virtual Machine Extension Image.");

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    location: locationSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const versionScopedShape = {
  subscriptionId: subscriptionIdSchema,
  location: locationSchema,
  publisher: publisherSchema,
  type: typeSchema,
  version: versionSchema,
  apiVersion: apiVersionSchema,
};

const deleteSchema = z.object(versionScopedShape).strict();

const getSchema = z.object(versionScopedShape).strict();

const createSchema = z
  .object({
    ...versionScopedShape,
    body: vmExtensionParametersSchema,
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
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
      name: "vm_extensions_list",
      description:
        "Returns a list of all Virtual Machine Extension Images for the current location via GET /artifactTypes/VMExtension.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension",
      operationId: "VMExtensions_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<VMExtensionList> => {
          const result = await client.vmExtensionsList({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            apiVersion: parsed.apiVersion,
          });
          return Array.isArray(result) ? result : [];
        }),
    },
    {
      name: "vm_extensions_delete",
      description:
        "Deletes the specified Virtual Machine Extension Image via DELETE on the publisher/type/version path.",
      method: "DELETE",
      path:
        "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension/publishers/{publisher}/types/{type}/versions/{version}",
      operationId: "VMExtensions_Delete",
      inputSchema: deleteSchema,
      handler: (input) =>
        run(deleteSchema, input, async (parsed) => {
          await client.vmExtensionsDelete({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            publisher: parsed.publisher,
            type: parsed.type,
            version: parsed.version,
            apiVersion: parsed.apiVersion,
          });
          return { deleted: true, version: parsed.version };
        }),
    },
    {
      name: "vm_extensions_get",
      description:
        "Returns the requested Virtual Machine Extension Image matching publisher, type and version.",
      method: "GET",
      path:
        "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension/publishers/{publisher}/types/{type}/versions/{version}",
      operationId: "VMExtensions_Get",
      inputSchema: getSchema,
      handler: (input) =>
        run(getSchema, input, async (parsed): Promise<VMExtension> =>
          client.vmExtensionsGet({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            publisher: parsed.publisher,
            type: parsed.type,
            version: parsed.version,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "vm_extensions_create",
      description:
        "Creates a Virtual Machine Extension Image with the given publisher, type and version.",
      method: "PUT",
      path:
        "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/VMExtension/publishers/{publisher}/types/{type}/versions/{version}",
      operationId: "VMExtensions_Create",
      inputSchema: createSchema,
      handler: (input) =>
        run(createSchema, input, async (parsed): Promise<VMExtension> =>
          client.vmExtensionsCreate({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            publisher: parsed.publisher,
            type: parsed.type,
            version: parsed.version,
            apiVersion: parsed.apiVersion,
            body: parsed.body as VMExtensionParameters,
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
