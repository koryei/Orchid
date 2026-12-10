import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ApplicationInsightsComponentFavorite,
  type ClientOptions,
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

/** Semantic MCP server exposing every operation of the favorites API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-applicationinsights-favorites_api-2015-05-01-swagger";
const SERVER_VERSION = "0.0.1";

const FAVORITE_PATH =
  "/subscriptions/{subscriptionId}/resourceGroups/{resourceGroupName}/providers/Microsoft.Insights/components/{resourceName}/favorites";
const FAVORITE_ID_PATH = `${FAVORITE_PATH}/{favoriteId}`;

const subscriptionIdSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[0-9a-zA-Z._-]+$/)
  .describe("The ID of the target subscription.");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version override (defaults to 2015-05-01).");

const resourceGroupNameSchema = z
  .string()
  .min(1)
  .max(90)
  .regex(/^[-\w.()]+$/)
  .describe("The name of the resource group. The name is case insensitive.");

const resourceNameSchema = z
  .string()
  .min(1)
  .describe("The name of the Application Insights component resource.");

const favoriteIdSchema = z
  .string()
  .min(1)
  .describe("The Id of a specific favorite defined in the Application Insights component.");

const favoriteTypeSchema = z
  .enum(["shared", "user"])
  .optional()
  .describe("The type of favorite. Value can be either shared or user.");

const sourceTypeSchema = z
  .enum(["retention", "notebook", "sessions", "events", "userflows", "funnel", "impact", "segmentation"])
  .optional()
  .describe("Source type of favorite to return. Defaults to 'other' when left out.");

const canFetchContentSchema = z
  .boolean()
  .optional()
  .describe(
    "Flag indicating whether or not to return the full content for each applicable favorite. If false, only summary content is returned."
  );

const tagsFilterSchema = z
  .array(z.string().min(1))
  .optional()
  .describe("Tags that must be present on each favorite returned.");

const favoriteBodySchema = z
  .object({
    Category: z.string().optional().describe("Favorite category, as defined by the user at creation time."),
    Config: z.string().optional().describe("Configuration of this favorite, driven by the Azure portal UX."),
    FavoriteId: z.string().optional().describe("Internally assigned unique id of the favorite definition."),
    FavoriteType: z.enum(["shared", "user"]).optional(),
    IsGeneratedFromTemplate: z.boolean().optional(),
    Name: z.string().optional().describe("The user-defined name of the favorite."),
    SourceType: z.string().optional().describe("The source of the favorite definition."),
    Tags: z.array(z.string()).optional(),
    TimeModified: z.string().optional(),
    UserId: z.string().optional(),
    Version: z.string().optional().describe("This instance's version of the data model."),
  })
  .strict();

const componentSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const listSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    favoriteType: favoriteTypeSchema,
    sourceType: sourceTypeSchema,
    canFetchContent: canFetchContentSchema,
    tags: tagsFilterSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const favoriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    favoriteId: favoriteIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const writeFavoriteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    resourceGroupName: resourceGroupNameSchema,
    resourceName: resourceNameSchema,
    favoriteId: favoriteIdSchema,
    favorite: favoriteBodySchema,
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
      name: "favorites_list",
      description: "Gets a list of favorites defined within an Application Insights component.",
      method: "GET",
      path: FAVORITE_PATH,
      operationId: "Favorites_List",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<ApplicationInsightsComponentFavorite[]> =>
          client.listFavorites(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
            },
            {
              favoriteType: parsed.favoriteType,
              sourceType: parsed.sourceType,
              canFetchContent: parsed.canFetchContent,
              tags: parsed.tags,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "favorites_get",
      description: "Get a single favorite by its FavoriteId, defined within an Application Insights component.",
      method: "GET",
      path: FAVORITE_ID_PATH,
      operationId: "Favorites_Get",
      inputSchema: favoriteSchema,
      handler: (input) =>
        run(favoriteSchema, input, async (parsed): Promise<ApplicationInsightsComponentFavorite> =>
          client.getFavorite(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              favoriteId: parsed.favoriteId,
            },
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "favorites_add",
      description: "Adds a new favorite to an Application Insights component.",
      method: "PUT",
      path: FAVORITE_ID_PATH,
      operationId: "Favorites_Add",
      inputSchema: writeFavoriteSchema,
      handler: (input) =>
        run(writeFavoriteSchema, input, async (parsed): Promise<ApplicationInsightsComponentFavorite> =>
          client.addFavorite(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              favoriteId: parsed.favoriteId,
            },
            parsed.favorite,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "favorites_update",
      description: "Updates a favorite that has already been added to an Application Insights component.",
      method: "PATCH",
      path: FAVORITE_ID_PATH,
      operationId: "Favorites_Update",
      inputSchema: writeFavoriteSchema,
      handler: (input) =>
        run(writeFavoriteSchema, input, async (parsed): Promise<ApplicationInsightsComponentFavorite> =>
          client.updateFavorite(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              favoriteId: parsed.favoriteId,
            },
            parsed.favorite,
            { apiVersion: parsed.apiVersion }
          )
        ),
    },
    {
      name: "favorites_delete",
      description: "Remove a favorite that is associated to an Application Insights component.",
      method: "DELETE",
      path: FAVORITE_ID_PATH,
      operationId: "Favorites_Delete",
      inputSchema: favoriteSchema,
      handler: (input) =>
        run(favoriteSchema, input, async (parsed): Promise<null> => {
          await client.deleteFavorite(
            {
              resourceGroupName: parsed.resourceGroupName,
              resourceName: parsed.resourceName,
              favoriteId: parsed.favoriteId,
            },
            { apiVersion: parsed.apiVersion }
          );
          return null;
        }),
    },
    {
      name: "favorites_component_overview",
      description:
        "Convenience workflow: lists every favorite of a component and summarizes them by favorite type and tag.",
      method: "GET",
      path: FAVORITE_PATH,
      operationId: "Favorites_List",
      inputSchema: componentSchema,
      handler: (input) =>
        run(componentSchema, input, async (parsed) => {
          const favorites = await client.listFavorites(
            { resourceGroupName: parsed.resourceGroupName, resourceName: parsed.resourceName },
            {},
            { apiVersion: parsed.apiVersion }
          );
          const byType: Record<string, number> = {};
          const byTag: Record<string, number> = {};
          for (const favorite of favorites) {
            const type = favorite.FavoriteType ?? "unknown";
            byType[type] = (byType[type] ?? 0) + 1;
            for (const tag of favorite.Tags ?? []) {
              byTag[tag] = (byTag[tag] ?? 0) + 1;
            }
          }
          return { total: favorites.length, byType, byTag };
        }),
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

export type { ClientOptions };
