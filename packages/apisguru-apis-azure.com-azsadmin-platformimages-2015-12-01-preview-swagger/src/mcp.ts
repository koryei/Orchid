import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PlatformImage,
  type PlatformImageList,
  type PlatformImageParameters,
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

/** Semantic MCP server exposing every operation of the platform images API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-platformimages-2015-12-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const COLLECTION_PATH =
  "/subscriptions/{subscriptionId}/providers/Microsoft.Compute.Admin/locations/{location}/artifactTypes/platformImage";

const IMAGE_PATH = `${COLLECTION_PATH}/publishers/{publisher}/offers/{offer}/skus/{sku}/versions/{version}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API Version query parameter, e.g. 2015-12-01-preview");

const collectionFields = {
  subscriptionId: z
    .string()
    .min(1)
    .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription."),
  location: z.string().min(1).describe("Location of the resource, e.g. local."),
  apiVersion: apiVersionSchema,
};

const imageFields = {
  ...collectionFields,
  publisher: z.string().min(1).describe("Name of the publisher."),
  offer: z.string().min(1).describe("Name of the offer."),
  sku: z.string().min(1).describe("Name of the SKU."),
  version: z.string().min(1).describe("The version of the resource."),
};

const dataDiskSchema = z
  .object({
    lun: z.number().int().optional().describe("Logical unit number."),
    uri: z.string().optional().describe("Location of the disk template."),
  })
  .strict()
  .describe("Information about a data disk.");

const osTypeSchema = z
  .enum(["Unknown", "Windows", "Linux"])
  .describe("Operating system type.");

const platformImagePropertiesSchema = z
  .object({
    dataDisks: z.array(dataDiskSchema).optional().describe("Data disks used by the platform image."),
    details: z
      .object({
        billingPartNumber: z
          .string()
          .optional()
          .describe("The part number is used to bill for software costs."),
      })
      .strict()
      .optional()
      .describe("Information about the disk image."),
    osDisk: z
      .object({
        osType: osTypeSchema.optional(),
        uri: z.string().optional().describe("Location of the disk."),
      })
      .strict()
      .optional()
      .describe("Operating system disk."),
    provisioningState: z
      .enum(["Creating", "Failed", "Succeeded", "Canceled"])
      .optional()
      .describe("The provisioning state of the resource."),
  })
  .strict()
  .describe("Properties of a platform image.");

const platformImageParametersSchema = z
  .object({
    properties: platformImagePropertiesSchema.optional(),
  })
  .strict()
  .describe("Parameters used to create a new platform image.");

const platformImagesListSchema = z.object(collectionFields).strict();

const platformImageGetSchema = z.object(imageFields).strict();

const platformImageDeleteSchema = z.object(imageFields).strict();

const platformImageCreateSchema = z
  .object({ ...imageFields, body: platformImageParametersSchema })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "platformImages_list",
      description: `Returns a list of all platform images from GET ${COLLECTION_PATH}.`,
      method: "GET",
      path: COLLECTION_PATH,
      operationId: "PlatformImages_List",
      inputSchema: platformImagesListSchema,
      handler: (input) =>
        run(
          platformImagesListSchema,
          input,
          async (parsed): Promise<PlatformImageList> =>
            client.platformImagesList({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "platformImages_get",
      description: `Returns the specific platform image matching publisher, offer, sku and version from GET ${IMAGE_PATH}.`,
      method: "GET",
      path: IMAGE_PATH,
      operationId: "PlatformImages_Get",
      inputSchema: platformImageGetSchema,
      handler: (input) =>
        run(
          platformImageGetSchema,
          input,
          async (parsed): Promise<PlatformImage> =>
            client.platformImagesGet({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              publisher: parsed.publisher,
              offer: parsed.offer,
              sku: parsed.sku,
              version: parsed.version,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "platformImages_delete",
      description: `Deletes a platform image matching publisher, offer, sku and version via DELETE ${IMAGE_PATH}.`,
      method: "DELETE",
      path: IMAGE_PATH,
      operationId: "PlatformImages_Delete",
      inputSchema: platformImageDeleteSchema,
      handler: (input) =>
        run(platformImageDeleteSchema, input, async (parsed): Promise<null> => {
          await client.platformImagesDelete({
            subscriptionId: parsed.subscriptionId,
            location: parsed.location,
            publisher: parsed.publisher,
            offer: parsed.offer,
            sku: parsed.sku,
            version: parsed.version,
            apiVersion: parsed.apiVersion,
          });
          return null;
        }),
    },
    {
      name: "platformImages_create",
      description: `Creates a new platform image with the given publisher, offer, sku and version via PUT ${IMAGE_PATH}.`,
      method: "PUT",
      path: IMAGE_PATH,
      operationId: "PlatformImages_Create",
      inputSchema: platformImageCreateSchema,
      handler: (input) =>
        run(
          platformImageCreateSchema,
          input,
          async (parsed): Promise<PlatformImage> => {
            const body: PlatformImageParameters = {
              properties: parsed.body.properties,
            };
            return client.platformImagesCreate({
              subscriptionId: parsed.subscriptionId,
              location: parsed.location,
              publisher: parsed.publisher,
              offer: parsed.offer,
              sku: parsed.sku,
              version: parsed.version,
              apiVersion: parsed.apiVersion,
              body,
            });
          }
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
