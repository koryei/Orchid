import { z } from "zod";
import { ApiError, OrchidClient } from "./client";

export type McpTextContent = { readonly type: "text"; readonly text: string };

export type McpToolResult = {
  readonly content: readonly McpTextContent[];
  readonly isError?: boolean;
};

export type McpTool<Schema extends z.ZodTypeAny = z.ZodTypeAny> = {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: Schema;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
};

export type McpServer = {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
};

/** Entity types accepted by the publish endpoints. */
export const ENTITY_TYPES = ["event", "venue", "attraction"] as const;

/** JSON-patch operations accepted by the augmentation endpoints. */
export const CHANGE_OPS = ["add", "remove", "replace", "move", "copy", "test"] as const;

export const sourceSchema = z
  .object({
    id: z
      .string()
      .regex(/^[a-zA-Z0-9_-]*$/)
      .optional()
      .describe("ID of the entity in the source system"),
    name: z.string().regex(/^[a-zA-Z0-9_-]*$/).optional().describe("Source name"),
  })
  .strict();

export const augmentationDataSchema = z
  .object({
    changes: z
      .array(
        z
          .object({
            op: z.enum(CHANGE_OPS).describe("Operation to apply on the entity"),
            path: z.string().min(1).describe("JSON path from the root of the document"),
            from: z.string().optional().describe("JSON path of the source entity for move/copy"),
            value: z.record(z.string(), z.unknown()).optional().describe("Data to change"),
          })
          .strict()
      )
      .min(1)
      .describe("List of changes to apply to the related entity"),
    relatedEntityId: z.string().min(1).describe("Id of the entity to apply the augmentation data"),
    relatedEntityType: z.enum(ENTITY_TYPES).describe("Type of the entity to apply the augmentation data"),
    source: z.string().min(1).describe("The source where the augmentation data came from"),
    versionNumber: z.number().int().describe("Version of this augmentation data"),
    score: z.number().min(0).max(100).optional().describe("Confidence (%) of the augmentation data"),
  })
  .strict();

export const licensingInformationSchema = z
  .object({
    license: z.string().min(1).describe("License name"),
    regionRestriction: z
      .object({ allowed: z.array(z.string()).optional().describe("Restrictions based on regions") })
      .strict()
      .optional(),
  })
  .strict();

export const videoSchema = z
  .object({
    url: z.string().min(1).describe("The url of the video"),
    source: sourceSchema,
    licensingInformation: licensingInformationSchema,
    embedUrl: z.string().min(1).optional().describe("The url of the embedded video"),
  })
  .strict();

const multilingualSchema = z.record(z.string(), z.string());
const idSchema = z.string().min(1).describe("ID of the entity");
const correlationSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Unique correlation id to trace the request, overrides the client default");

const withId = (body: z.ZodTypeAny): z.ZodTypeAny =>
  z.object({ id: idSchema, body, correlationId: correlationSchema }).strict();

const withBody = (body: z.ZodTypeAny): z.ZodTypeAny =>
  z.object({ body, correlationId: correlationSchema }).strict();

const attractionBodySchema = z
  .object({
    type: z.enum(ENTITY_TYPES),
    names: multilingualSchema.optional(),
    descriptions: multilingualSchema.optional(),
    additionalInfos: multilingualSchema.optional(),
    url: z.string().optional(),
    version: z.number().int().optional(),
    source: sourceSchema.optional(),
    active: z.boolean().optional(),
    test: z.boolean().optional(),
    discoverable: z.boolean().optional(),
  })
  .passthrough();

const venueBodySchema = z
  .object({
    type: z.enum(ENTITY_TYPES),
    names: multilingualSchema.optional(),
    descriptions: multilingualSchema.optional(),
    additionalInfos: multilingualSchema.optional(),
    timezone: z.string().optional(),
    currency: z.string().optional(),
    postalCode: z.string().optional(),
    url: z.string().optional(),
    version: z.number().int().optional(),
    source: sourceSchema.optional(),
    active: z.boolean().optional(),
    test: z.boolean().optional(),
    discoverable: z.boolean().optional(),
  })
  .passthrough();

const eventBodySchema = z
  .object({
    type: z.enum(ENTITY_TYPES),
    names: multilingualSchema.optional(),
    descriptions: multilingualSchema.optional(),
    additionalInfos: multilingualSchema.optional(),
    infos: multilingualSchema.optional(),
    pleaseNotes: multilingualSchema.optional(),
    url: z.string().optional(),
    units: z.string().optional(),
    version: z.number().int().optional(),
    active: z.boolean().optional(),
    test: z.boolean().optional(),
    discoverable: z.boolean().optional(),
  })
  .passthrough();

const entitlementBodySchema = z
  .object({
    data: z.record(z.string(), z.unknown()).describe("The actual entitlements information"),
    relatedEntityType: z.enum(ENTITY_TYPES),
    source: z.literal("ticketmaster"),
    relatedEntityId: z.string().optional(),
    relatedEntitySource: sourceSchema.optional(),
    versionNumber: z.number().int().optional(),
  })
  .strict();

const extensionBodySchema = z
  .object({
    data: z.record(z.string(), z.unknown()).describe("The actual information to add to the entity"),
    relatedEntityType: z.enum(ENTITY_TYPES),
    source: z.string().min(1),
    type: z.string().min(1).describe("The type of the extension"),
    relatedEntityId: z.string().optional(),
    relatedEntitySource: sourceSchema.optional(),
    versionNumber: z.number().int().optional(),
  })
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
  const attraction = withBody(attractionBodySchema);
  const venue = withBody(venueBodySchema);
  const event = withBody(eventBodySchema);
  const entitlement = withBody(entitlementBodySchema);
  const extension = withBody(extensionBodySchema);
  const patch = withId(augmentationDataSchema);
  const video = withId(videoSchema);

  return [
    {
      name: "publish_attraction",
      description: "Publish an attraction to the Discovery API (POST /publish/v2/attractions).",
      method: "POST",
      path: "/publish/v2/attractions",
      operationId: "publishAttraction",
      inputSchema: attraction,
      handler: (input) =>
        run(attraction, input, async (parsed) =>
          client.publishAttraction(parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "patch_attraction",
      description: "Apply an augmentation patch on an attraction (PATCH /publish/v2/attractions/{id}).",
      method: "PATCH",
      path: "/publish/v2/attractions/{id}",
      operationId: "patchAttraction",
      inputSchema: patch,
      handler: (input) =>
        run(patch, input, async (parsed) =>
          client.patchAttraction(parsed.id, parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "publish_attraction_videos",
      description: "Publish a video on an attraction (POST /publish/v2/attractions/{id}/videos).",
      method: "POST",
      path: "/publish/v2/attractions/{id}/videos",
      operationId: "publishAttractionVideos",
      inputSchema: video,
      handler: (input) =>
        run(video, input, async (parsed) =>
          client.publishAttractionVideos(parsed.id, parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "publish_entitlements",
      description: "Publish entitlements on an entity (POST /publish/v2/entitlements).",
      method: "POST",
      path: "/publish/v2/entitlements",
      operationId: "publishEntitlements",
      inputSchema: entitlement,
      handler: (input) =>
        run(entitlement, input, async (parsed) =>
          client.publishEntitlements(parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "publish_event",
      description: "Publish an event to the Discovery API (POST /publish/v2/events).",
      method: "POST",
      path: "/publish/v2/events",
      operationId: "publishEvent",
      inputSchema: event,
      handler: (input) =>
        run(event, input, async (parsed) =>
          client.publishEvent(parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "patch_event",
      description: "Apply an augmentation patch on an event (PATCH /publish/v2/events/{id}).",
      method: "PATCH",
      path: "/publish/v2/events/{id}",
      operationId: "patchEvent",
      inputSchema: patch,
      handler: (input) =>
        run(patch, input, async (parsed) =>
          client.patchEvent(parsed.id, parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "publish_event_videos",
      description: "Publish a video on an event (POST /publish/v2/events/{id}/videos).",
      method: "POST",
      path: "/publish/v2/events/{id}/videos",
      operationId: "publishEventVideos",
      inputSchema: video,
      handler: (input) =>
        run(video, input, async (parsed) =>
          client.publishEventVideos(parsed.id, parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "publish_extension",
      description: "Publish an extension on an entity (POST /publish/v2/extensions).",
      method: "POST",
      path: "/publish/v2/extensions",
      operationId: "publishExtension",
      inputSchema: extension,
      handler: (input) =>
        run(extension, input, async (parsed) =>
          client.publishExtension(parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "publish_venue",
      description: "Publish a venue to the Discovery API (POST /publish/v2/venues).",
      method: "POST",
      path: "/publish/v2/venues",
      operationId: "publishVenue",
      inputSchema: venue,
      handler: (input) =>
        run(venue, input, async (parsed) =>
          client.publishVenue(parsed.body, { correlationId: parsed.correlationId })
        ),
    },
    {
      name: "patch_venue",
      description: "Apply an augmentation patch on a venue (PATCH /publish/v2/venues/{id}).",
      method: "PATCH",
      path: "/publish/v2/venues/{id}",
      operationId: "patchVenue",
      inputSchema: patch,
      handler: (input) =>
        run(patch, input, async (parsed) =>
          client.patchVenue(parsed.id, parsed.body, { correlationId: parsed.correlationId })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: "apisguru-apis-ticketmaster.com-publish-v2-openapi",
    version: "0.0.1",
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
