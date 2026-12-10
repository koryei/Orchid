import { z } from "zod";
import {
  GalleryItemClient,
  ApiError,
  type GalleryItem,
  type GalleryItemList,
  type GalleryItemProperties,
  type GalleryItemUriPayload,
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

/** Semantic MCP server exposing every operation of the Gallery Management API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-galleryitem-2015-04-01-swagger";
const SERVER_VERSION = "0.0.1";

const GALLERY_ITEMS_PATH =
  "/subscriptions/{subscriptionId}/providers/microsoft.gallery.admin/galleryItems";
const GALLERY_ITEM_PATH = `${GALLERY_ITEMS_PATH}/{galleryItemName}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Microsoft Azure subscription.");
const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version; defaults to 2016-05-01.");
const galleryItemNameSchema = z
  .string()
  .min(1)
  .describe(
    "Identity of the gallery item. Includes publisher name, item name, and may include version separated by period character."
  );

const stringDictionarySchema = z.record(z.string()).describe("Dictionary of string key-value pairs.");

const artifactSchema = z
  .object({
    name: z.string().optional().describe("Name of the artifact."),
    type: z
      .enum(["template", "fragment", "custom", "metadata"])
      .optional()
      .describe("Artifact type."),
    uri: z.string().optional().describe("URI to the artifact."),
  })
  .strict();

const definitionTemplatesSchema = z
  .object({
    defaultDeploymentTemplateId: z.string().optional().describe("Default deployment template ID."),
    deploymentFragmentFileUris: stringDictionarySchema
      .optional()
      .describe("Deployment fragment file IDs defined in the package manifest."),
    deploymentTemplateFileUris: stringDictionarySchema
      .optional()
      .describe("Deployment template file IDs defined in the package manifest."),
    uiDefinitionFileUri: z.string().optional().describe("UI definition file URI."),
  })
  .strict();

const filterSchema = z
  .object({
    type: z.string().optional().describe("Filter type."),
    value: z.string().optional().describe("Filter value."),
  })
  .strict();

const imageSchema = z
  .object({
    id: z.string().optional().describe("ID of the image."),
    type: z.string().optional().describe("Type of image."),
    uri: z.string().optional().describe("URI to the image."),
  })
  .strict();

const imageGroupSchema = z
  .object({
    context: z.string().optional().describe("Image group identifier."),
    items: z.array(imageSchema).optional().describe("List of images."),
  })
  .strict();

const linkPropertiesSchema = z
  .object({
    displayName: z.string().optional().describe("Display name of the link."),
    id: z.string().optional().describe("ID of the link."),
    uri: z.string().optional().describe("URI of the link."),
  })
  .strict();

const marketingMaterialSchema = z
  .object({
    learnUri: z.string().optional().describe("URI to educational material."),
    path: z.string().optional().describe("Path to the marketing site."),
  })
  .strict();

const openPropertySchema = z
  .object({
    properties: z.record(z.object({})).optional().describe("Dictionary of dynamic properties."),
  })
  .strict();

const planSchema = z
  .object({
    description: z.string().optional().describe("Description of the plan."),
    displayName: z.string().optional().describe("Display name of the plan."),
    planId: z.string().optional().describe("Plan identifier."),
    summary: z.string().optional().describe("Summary of the plan."),
  })
  .strict();

const offerDetailsSchema = z
  .object({
    offerId: z.string().optional().describe("Offer identifier."),
    plans: z.array(planSchema).optional().describe("List of plans available for the offer."),
    publisherId: z.string().optional().describe("Publisher identifier."),
  })
  .strict();

const productSchema = z
  .object({
    displayName: z.string().optional().describe("Display name of the product."),
    legalTerms: z.string().optional().describe("Legal terms of the product."),
    legalTermsUri: z.string().optional().describe("URI to the legal terms of the product."),
    offerDetails: offerDetailsSchema.optional().describe("Offer details of the product."),
    pricingDetailsUri: z.string().optional().describe("URI to the pricing details of the product."),
    privacyPolicy: z.string().optional().describe("Privacy policy of the product."),
    privacyPolicyUri: z.string().optional().describe("URI to the privacy policy of the product."),
    publisherDisplayName: z.string().optional().describe("Publisher display name of the product."),
  })
  .strict();

const galleryItemPropertiesSchema: z.ZodType<GalleryItemProperties> = z
  .object({
    additionalProperties: stringDictionarySchema
      .optional()
      .describe("List of additional properties provided for the item."),
    artifacts: z.array(artifactSchema).optional().describe("List of artifacts for the gallery item."),
    categoryIds: z.array(z.string()).optional().describe("List of category IDs the gallery item belongs to."),
    changedTime: z.string().optional().describe("Last update time of gallery item."),
    createdTime: z.string().optional().describe("The date and time that the gallery item was created."),
    definitionTemplates: definitionTemplatesSchema.optional().describe("Holds UI definition and templates."),
    description: z.string().optional().describe("The description of the gallery item."),
    filters: z.array(filterSchema).optional().describe("List of filters for the gallery item."),
    iconFileUris: z
      .object({
        hero: z.string().optional().describe("URI to the hero icon."),
        large: z.string().optional().describe("URI to the large icon."),
        medium: z.string().optional().describe("URI to the medium icon."),
        small: z.string().optional().describe("URI to the small icon."),
        wide: z.string().optional().describe("URI to the wide icon."),
      })
      .strict()
      .optional()
      .describe("URIs to icon files."),
    identity: z.string().optional().describe("Identity of the gallery item."),
    images: z.array(imageGroupSchema).optional().describe("List of images."),
    itemDisplayName: z.string().optional().describe("Displayed name in the portal."),
    itemName: z
      .string()
      .optional()
      .describe("The display name for the gallery item, for the locale of the request."),
    itemType: z
      .enum(["GalleryItem", "ItemGroup"])
      .optional()
      .describe("Describes the type of the gallery item, either GalleryItem or ItemGroup."),
    links: z.array(linkPropertiesSchema).optional().describe("Links provided for the item."),
    longSummary: z.string().optional().describe("Long summary of the gallery item."),
    marketingMaterial: marketingMaterialSchema.optional().describe("Marketing material for the item."),
    metadata: openPropertySchema.optional().describe("Open type used to define dynamic properties."),
    products: z.array(productSchema).optional().describe("List of products."),
    properties: stringDictionarySchema.optional().describe("List of properties provided for the item."),
    publisher: z.string().optional().describe("The publisher of the gallery item."),
    publisherDisplayName: z.string().optional().describe("Display name of the publisher."),
    resourceGroupName: z.string().optional().describe("Resource group name the gallery item belongs too."),
    screenshotUris: z.array(z.string()).optional().describe("List of screenshot image URIs."),
    summary: z.string().optional().describe("Short summary of the gallery item."),
    uiDefinitionUri: z.string().optional().describe("The URL of the view definition object."),
    version: z.string().optional().describe("The version identifier of the gallery item."),
  })
  .strict();

const galleryItemSchema: z.ZodType<GalleryItem> = z
  .object({
    id: z.string().optional().describe("URI of the resource."),
    location: z.string().optional().describe("Location of the resource."),
    name: z.string().optional().describe("Name of the resource."),
    properties: galleryItemPropertiesSchema.optional().describe("Properties of a gallery item."),
    tags: stringDictionarySchema.optional().describe("List of key-value pairs."),
    type: z.string().optional().describe("Type of the resource."),
  })
  .strict();

const galleryItemUriPayloadSchema: z.ZodType<GalleryItemUriPayload> = z
  .object({
    galleryItemUri: z
      .string()
      .optional()
      .describe("URI for your gallery package that has already been uploaded online."),
  })
  .strict();

const listGalleryItemsSchema = z.object({ subscriptionId: subscriptionIdSchema, apiVersion: apiVersionSchema }).strict();

const createGalleryItemSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
    body: galleryItemUriPayloadSchema.describe("The URI to the gallery item JSON file."),
  })
  .strict();

const galleryItemRefSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    galleryItemName: galleryItemNameSchema,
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
export function createMcpTools(client: GalleryItemClient): readonly McpTool[] {
  return [
    {
      name: "gallery_items_list",
      description: "Lists gallery items.",
      method: "GET",
      path: GALLERY_ITEMS_PATH,
      operationId: "GalleryItems_List",
      inputSchema: listGalleryItemsSchema,
      handler: (input) =>
        run(
          listGalleryItemsSchema,
          input,
          async (parsed): Promise<GalleryItemList> => client.listGalleryItems(parsed)
        ),
    },
    {
      name: "gallery_items_create",
      description: "Uploads a provider gallery item to the storage.",
      method: "POST",
      path: GALLERY_ITEMS_PATH,
      operationId: "GalleryItems_Create",
      inputSchema: createGalleryItemSchema,
      handler: (input) =>
        run(
          createGalleryItemSchema,
          input,
          async (parsed): Promise<GalleryItem> => client.createGalleryItem(parsed)
        ),
    },
    {
      name: "gallery_items_get",
      description: "Get a specific gallery item.",
      method: "GET",
      path: GALLERY_ITEM_PATH,
      operationId: "GalleryItems_Get",
      inputSchema: galleryItemRefSchema,
      handler: (input) =>
        run(
          galleryItemRefSchema,
          input,
          async (parsed): Promise<GalleryItem> => client.getGalleryItem(parsed)
        ),
    },
    {
      name: "gallery_items_delete",
      description: "Delete a specific gallery item.",
      method: "DELETE",
      path: GALLERY_ITEM_PATH,
      operationId: "GalleryItems_Delete",
      inputSchema: galleryItemRefSchema,
      handler: (input) =>
        run(galleryItemRefSchema, input, async (parsed): Promise<null> => {
          await client.deleteGalleryItem(parsed);
          return null;
        }),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: GalleryItemClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new GalleryItemClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new GalleryItemClient());
