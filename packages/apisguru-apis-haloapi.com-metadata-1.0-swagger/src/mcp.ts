import { z } from "zod";
import { ApiError, HaloMetadataClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the Halo metadata API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-haloapi.com-metadata-1.0-swagger";
const SERVER_VERSION = "1.0.0";

const languageField = z
  .string()
  .min(1)
  .optional()
  .describe("Desired language for the metadata, sent as the Accept-Language header (default en)");

const startAtField = z
  .number()
  .int()
  .min(0)
  .multipleOf(100)
  .optional()
  .describe("Index of the first item to return; must be a multiple of 100 (default 0)");

const idField = z.string().min(1).describe("Unique identifier of the requested content item");

const languageSchema = z.object({ language: languageField }).strict();
const itemSchema = z.object({ id: idField, language: languageField }).strict();
const pagedSchema = z.object({ startAt: startAtField, language: languageField }).strict();
const pagedNoLanguageSchema = z.object({ startAt: startAtField }).strict();

interface LanguageInput {
  language?: string;
}

interface ItemInput extends LanguageInput {
  id: string;
}

interface PagedInput extends LanguageInput {
  startAt?: number;
}

interface PagedNoLanguageInput {
  startAt?: number;
}

interface ToolDescriptor {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly execute: (client: HaloMetadataClient, input: Record<string, unknown>) => Promise<unknown>;
}

function languageTool(
  name: string,
  path: string,
  operationId: string,
  description: string,
  call: (client: HaloMetadataClient, input: LanguageInput) => Promise<unknown>
): ToolDescriptor {
  return {
    name,
    description,
    path,
    operationId,
    inputSchema: languageSchema,
    execute: (client, input) => call(client, input as LanguageInput),
  };
}

function itemTool(
  name: string,
  path: string,
  operationId: string,
  description: string,
  call: (client: HaloMetadataClient, input: ItemInput) => Promise<unknown>
): ToolDescriptor {
  return {
    name,
    description,
    path,
    operationId,
    inputSchema: itemSchema,
    execute: (client, input) => call(client, input as unknown as ItemInput),
  };
}

function pagedTool(
  name: string,
  path: string,
  operationId: string,
  description: string,
  call: (client: HaloMetadataClient, input: PagedInput) => Promise<unknown>
): ToolDescriptor {
  return {
    name,
    description,
    path,
    operationId,
    inputSchema: pagedSchema,
    execute: (client, input) => call(client, input as PagedInput),
  };
}

function pagedNoLanguageTool(
  name: string,
  path: string,
  operationId: string,
  description: string,
  call: (client: HaloMetadataClient, input: PagedNoLanguageInput) => Promise<unknown>
): ToolDescriptor {
  return {
    name,
    description,
    path,
    operationId,
    inputSchema: pagedNoLanguageSchema,
    execute: (client, input) => call(client, input as PagedNoLanguageInput),
  };
}

function listDescriptors(): ToolDescriptor[] {
  return [
    languageTool("halo5CampaignMissions", "/h5/metadata/campaign-missions", "Halo-5-Campaign-Missions", "Halo 5 campaign missions metadata.", (c, i) => c.halo5CampaignMissions(i)),
    languageTool("halo5Commendations", "/h5/metadata/commendations", "Halo-5-Commendations", "Halo 5 commendations metadata.", (c, i) => c.halo5Commendations(i)),
    languageTool("halo5CompanyCommendations", "/h5/metadata/company-commendations", "Halo-5-Company-Commendations", "Halo 5 company commendations metadata.", (c, i) => c.halo5CompanyCommendations(i)),
    languageTool("halo5CsrDesignations", "/h5/metadata/csr-designations", "Halo-5-CSR-Designations", "Halo 5 CSR designations metadata.", (c, i) => c.halo5CsrDesignations(i)),
    languageTool("halo5Enemies", "/h5/metadata/enemies", "Halo-5-Enemies", "Halo 5 enemy metadata.", (c, i) => c.halo5Enemies(i)),
    languageTool("halo5FlexibleStats", "/h5/metadata/flexible-stats", "Halo-5-Flexible-Stats", "Halo 5 flexible stat definitions.", (c, i) => c.halo5FlexibleStats(i)),
    languageTool("halo5GameBaseVariants", "/h5/metadata/game-base-variants", "Halo-5-Game-Base-Variants", "Halo 5 game base variants metadata.", (c, i) => c.halo5GameBaseVariants(i)),
    itemTool("halo5GameVariant", "/h5/metadata/game-variants/{id}", "Halo-5-Game-Variant", "Halo 5 game variant by ID.", (c, i) => c.halo5GameVariant(i.id, i)),
    languageTool("halo5Impulses", "/h5/metadata/impulses", "Halo-5-Impulses", "Halo 5 impulse metadata.", (c, i) => c.halo5Impulses(i)),
    itemTool("halo5MapVariant", "/h5/metadata/map-variants/{id}", "Halo-5-Map-Variant", "Halo 5 map variant by ID.", (c, i) => c.halo5MapVariant(i.id, i)),
    languageTool("halo5Maps", "/h5/metadata/maps", "Halo-5-Maps", "Halo 5 map metadata.", (c, i) => c.halo5Maps(i)),
    languageTool("halo5Medals", "/h5/metadata/medals", "Halo-5-Medals", "Halo 5 medal metadata.", (c, i) => c.halo5Medals(i)),
    languageTool("halo5Playlists", "/h5/metadata/playlists", "Halo-5-Playlists", "Halo 5 playlist metadata.", (c, i) => c.halo5Playlists(i)),
    itemTool("halo5RequisitionPack", "/h5/metadata/requisition-packs/{id}", "Halo-5-Requisition-Pack", "Halo 5 requisition pack by ID.", (c, i) => c.halo5RequisitionPack(i.id, i)),
    itemTool("halo5Requisition", "/h5/metadata/requisitions/{id}", "Halo-5-Requisition", "Halo 5 requisition by ID.", (c, i) => c.halo5Requisition(i.id, i)),
    languageTool("halo5Seasons", "/h5/metadata/seasons", "Halo-5-Seasons", "Halo 5 season metadata.", (c, i) => c.halo5Seasons(i)),
    languageTool("halo5Skulls", "/h5/metadata/skulls", "Halo-5-Skulls", "Halo 5 skull metadata.", (c, i) => c.halo5Skulls(i)),
    languageTool("halo5SpartanRanks", "/h5/metadata/spartan-ranks", "Halo-5-Spartan-Ranks", "Halo 5 Spartan rank metadata.", (c, i) => c.halo5SpartanRanks(i)),
    languageTool("halo5TeamColors", "/h5/metadata/team-colors", "Halo-5-Team-Colors", "Halo 5 team color metadata.", (c, i) => c.halo5TeamColors(i)),
    languageTool("halo5Vehicles", "/h5/metadata/vehicles", "Halo-5-Vehicles", "Halo 5 vehicle metadata.", (c, i) => c.halo5Vehicles(i)),
    languageTool("halo5Weapons", "/h5/metadata/weapons", "Halo-5-Weapons", "Halo 5 weapon metadata.", (c, i) => c.halo5Weapons(i)),
    pagedTool("haloWars2CampaignLevels", "/hw2/campaign-levels", "Halo-Wars-2-Campaign-Levels", "Halo Wars 2 campaign levels metadata.", (c, i) => c.haloWars2CampaignLevels(i)),
    pagedNoLanguageTool("haloWars2CampaignLogs", "/hw2/campaign-logs", "Halo-Wars-2-Campaign-Logs", "Halo Wars 2 campaign logs metadata.", (c, i) => c.haloWars2CampaignLogs(i)),
    pagedTool("haloWars2CardKeywords", "/hw2/card-keywords", "Halo-Wars-2-Card-Keywords", "Halo Wars 2 card keywords metadata.", (c, i) => c.haloWars2CardKeywords(i)),
    pagedTool("haloWars2Cards", "/hw2/cards", "Halo-Wars-2-Cards", "Halo Wars 2 cards metadata.", (c, i) => c.haloWars2Cards(i)),
    pagedTool("haloWars2CsrDesignations", "/hw2/csr-designations", "Halo-Wars-2-CSR-Designations", "Halo Wars 2 CSR designations metadata.", (c, i) => c.haloWars2CsrDesignations(i)),
    pagedTool("haloWars2Difficulties", "/hw2/difficulties", "Halo-Wars-2-Difficulties", "Halo Wars 2 difficulties metadata.", (c, i) => c.haloWars2Difficulties(i)),
    pagedNoLanguageTool("haloWars2GameObjectCategories", "/hw2/game-object-categories", "Halo-Wars-2-Game-Object-Categories", "Halo Wars 2 game object categories metadata.", (c, i) => c.haloWars2GameObjectCategories(i)),
    pagedTool("haloWars2GameObjects", "/hw2/game-objects", "Halo-Wars-2-Game-Objects", "Halo Wars 2 game objects metadata.", (c, i) => c.haloWars2GameObjects(i)),
    pagedTool("haloWars2LeaderPowers", "/hw2/leader-powers", "Halo-Wars-2-Leader-Powers", "Halo Wars 2 leader powers metadata.", (c, i) => c.haloWars2LeaderPowers(i)),
    pagedTool("haloWars2Leaders", "/hw2/leaders", "Halo-Wars-2-Leaders", "Halo Wars 2 leaders metadata.", (c, i) => c.haloWars2Leaders(i)),
    pagedTool("haloWars2Maps", "/hw2/maps", "Halo-Wars-2-Maps", "Halo Wars 2 maps metadata.", (c, i) => c.haloWars2Maps(i)),
    pagedTool("haloWars2Packs", "/hw2/packs", "Halo-Wars-2-Packs", "Halo Wars 2 packs metadata.", (c, i) => c.haloWars2Packs(i)),
    pagedTool("haloWars2Playlists", "/hw2/playlists", "Halo-Wars-2-Playlists", "Halo Wars 2 playlists metadata.", (c, i) => c.haloWars2Playlists(i)),
    pagedTool("haloWars2Seasons", "/hw2/seasons", "Halo-Wars-2-Seasons", "Halo Wars 2 seasons metadata.", (c, i) => c.haloWars2Seasons(i)),
    pagedTool("haloWars2SpartanRanks", "/hw2/spartan-ranks", "Halo-Wars-2-Spartan-Ranks", "Halo Wars 2 Spartan ranks metadata.", (c, i) => c.haloWars2SpartanRanks(i)),
    pagedTool("haloWars2Techs", "/hw2/techs", "Halo-Wars-2-Techs", "Halo Wars 2 techs metadata.", (c, i) => c.haloWars2Techs(i)),
  ];
}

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

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: HaloMetadataClient): readonly McpTool[] {
  return listDescriptors().map((descriptor): McpTool => ({
    name: descriptor.name,
    description: descriptor.description,
    method: "GET",
    path: descriptor.path,
    operationId: descriptor.operationId,
    inputSchema: descriptor.inputSchema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      const parsed = descriptor.inputSchema.safeParse(input ?? {});
      if (!parsed.success) {
        return errorResult(parsed.error);
      }
      try {
        return textResult(await descriptor.execute(client, parsed.data as Record<string, unknown>));
      } catch (error) {
        return errorResult(error);
      }
    },
  }));
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: HaloMetadataClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new HaloMetadataClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new HaloMetadataClient());

export type { ClientOptions };
