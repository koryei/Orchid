import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the TCGdex API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-tcgdex.net-2.0.0-openapi";
const SERVER_VERSION = "0.0.1";

const emptySchema = z.object({}).strict();

const cardIdSchema = z
  .object({ cardId: z.string().min(1).describe("Global card id, e.g. base1-1") })
  .strict();

const categorySchema = z
  .object({ category: z.string().min(1).describe("Card category, e.g. Pokemon") })
  .strict();

const dexIdSchema = z
  .object({ dexId: z.string().min(1).describe("Pokédex id, e.g. 65") })
  .strict();

const energyTypeSchema = z
  .object({ energyType: z.string().min(1).describe("Energy type, e.g. Fire") })
  .strict();

const hpSchema = z.object({ hp: z.string().min(1).describe("HP count, e.g. 80") }).strict();

const illustratorSchema = z
  .object({ illustrator: z.string().min(1).describe("Illustrator name, e.g. Ken Sugimori") })
  .strict();

const raritySchema = z.object({ rarity: z.string().min(1).describe("Rarity, e.g. Rare") }).strict();

const regulationMarkSchema = z
  .object({ regulationMark: z.string().min(1).describe("Regulation mark, e.g. D") })
  .strict();

const retreatSchema = z
  .object({ retreat: z.string().min(1).describe("Retreat cost count, e.g. 3") })
  .strict();

const serieSchema = z
  .object({ serie: z.string().min(1).describe("Series id or name, e.g. base") })
  .strict();

const setSchema = z.object({ set: z.string().min(1).describe("Set id or name, e.g. base1") }).strict();

const setCardSchema = z
  .object({
    set: z.string().min(1).describe("Set id or name, e.g. base1"),
    cardLocalId: z.string().min(1).describe("Card local id inside the set, e.g. 1"),
  })
  .strict();

const stageSchema = z
  .object({ stage: z.string().min(1).describe("Pokémon stage, e.g. Stage2") })
  .strict();

const suffixSchema = z
  .object({ suffix: z.string().min(1).describe("Card suffix, e.g. EX") })
  .strict();

const trainerTypeSchema = z
  .object({ trainerType: z.string().min(1).describe("Trainer type, e.g. Item") })
  .strict();

const typeSchema = z.object({ type: z.string().min(1).describe("Card type, e.g. Psychic") }).strict();

const variantSchema = z
  .object({ variant: z.string().min(1).describe("Print variant, e.g. holo") })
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
      name: "list_cards",
      description: "Fetch the list of cards from GET /cards.",
      method: "GET",
      path: "/cards",
      operationId: "cards",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listCards()),
    },
    {
      name: "get_card",
      description: "Find a card by its global id from GET /cards/{cardId}.",
      method: "GET",
      path: "/cards/{cardId}",
      operationId: "findPetsByTags",
      inputSchema: cardIdSchema,
      handler: (input) =>
        run(cardIdSchema, input, async (parsed) => client.getCard(parsed.cardId)),
    },
    {
      name: "list_categories",
      description: "List the card categories from GET /categories.",
      method: "GET",
      path: "/categories",
      operationId: "get_categories",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listCategories()),
    },
    {
      name: "get_category",
      description: "List the cards of a category from GET /categories/{category}.",
      method: "GET",
      path: "/categories/{category}",
      operationId: "get_categories_category",
      inputSchema: categorySchema,
      handler: (input) =>
        run(categorySchema, input, async (parsed) => client.getCategory(parsed.category)),
    },
    {
      name: "list_dex_ids",
      description: "List every Pokédex id appearing in the TCG from GET /dex-ids.",
      method: "GET",
      path: "/dex-ids",
      operationId: "get_dex_ids",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listDexIds()),
    },
    {
      name: "get_dex_id",
      description: "Get the cards containing a Pokédex id from GET /dex-ids/{dexId}.",
      method: "GET",
      path: "/dex-ids/{dexId}",
      operationId: "get_dex_ids_dexId",
      inputSchema: dexIdSchema,
      handler: (input) => run(dexIdSchema, input, async (parsed) => client.getDexId(parsed.dexId)),
    },
    {
      name: "list_energy_types",
      description: "List the energy types from GET /energy-types.",
      method: "GET",
      path: "/energy-types",
      operationId: "get_energy_types",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listEnergyTypes()),
    },
    {
      name: "get_energy_type",
      description: "Get the energy cards of a type from GET /energy-types/{energy-type}.",
      method: "GET",
      path: "/energy-types/{energy-type}",
      operationId: "get_energy_types_energy_type",
      inputSchema: energyTypeSchema,
      handler: (input) =>
        run(energyTypeSchema, input, async (parsed) => client.getEnergyType(parsed.energyType)),
    },
    {
      name: "list_hp",
      description: "List every possible HP value from GET /hp.",
      method: "GET",
      path: "/hp",
      operationId: "get_hp",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listHp()),
    },
    {
      name: "get_hp",
      description: "Get the Pokémon cards with a given HP from GET /hp/{hp}.",
      method: "GET",
      path: "/hp/{hp}",
      operationId: "get_hp_hp",
      inputSchema: hpSchema,
      handler: (input) => run(hpSchema, input, async (parsed) => client.getHp(parsed.hp)),
    },
    {
      name: "list_illustrators",
      description: "List every card illustrator from GET /illustrators.",
      method: "GET",
      path: "/illustrators",
      operationId: "get_illustrators",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listIllustrators()),
    },
    {
      name: "get_illustrator",
      description: "Get the cards of an illustrator from GET /illustrators/{illustrator}.",
      method: "GET",
      path: "/illustrators/{illustrator}",
      operationId: "get_illustrators_illustrator",
      inputSchema: illustratorSchema,
      handler: (input) =>
        run(illustratorSchema, input, async (parsed) => client.getIllustrator(parsed.illustrator)),
    },
    {
      name: "list_rarities",
      description: "List the card rarities from GET /rarities.",
      method: "GET",
      path: "/rarities",
      operationId: "get_rarities",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listRarities()),
    },
    {
      name: "get_rarity",
      description: "Get the cards of a rarity from GET /rarities/{rarity}.",
      method: "GET",
      path: "/rarities/{rarity}",
      operationId: "get_rarities_rarity",
      inputSchema: raritySchema,
      handler: (input) =>
        run(raritySchema, input, async (parsed) => client.getRarity(parsed.rarity)),
    },
    {
      name: "list_regulation_marks",
      description: "List the current regulation marks from GET /regulation-marks.",
      method: "GET",
      path: "/regulation-marks",
      operationId: "get_regulation_marks",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listRegulationMarks()),
    },
    {
      name: "get_regulation_mark",
      description:
        "Get every card respecting a regulation mark from GET /regulation-marks/{regulation-mark}.",
      method: "GET",
      path: "/regulation-marks/{regulation-mark}",
      operationId: "get_regulation_marks_regulation_mark",
      inputSchema: regulationMarkSchema,
      handler: (input) =>
        run(regulationMarkSchema, input, async (parsed) =>
          client.getRegulationMark(parsed.regulationMark)
        ),
    },
    {
      name: "list_retreats",
      description: "List the different retreat costs from GET /retreats.",
      method: "GET",
      path: "/retreats",
      operationId: "get_retreats",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listRetreats()),
    },
    {
      name: "get_retreat",
      description: "Get the cards with a retreat cost from GET /retreats/{retreat}.",
      method: "GET",
      path: "/retreats/{retreat}",
      operationId: "get_retreats_retreat",
      inputSchema: retreatSchema,
      handler: (input) =>
        run(retreatSchema, input, async (parsed) => client.getRetreat(parsed.retreat)),
    },
    {
      name: "list_series",
      description: "List every series from GET /series.",
      method: "GET",
      path: "/series",
      operationId: "get_series",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listSeries()),
    },
    {
      name: "get_serie",
      description: "Get one series and its sets from GET /series/{serie}.",
      method: "GET",
      path: "/series/{serie}",
      operationId: "get_series_serie",
      inputSchema: serieSchema,
      handler: (input) => run(serieSchema, input, async (parsed) => client.getSerie(parsed.serie)),
    },
    {
      name: "list_sets",
      description: "List every set from GET /sets.",
      method: "GET",
      path: "/sets",
      operationId: "get_sets",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listSets()),
    },
    {
      name: "get_set",
      description: "Get one set and its cards from GET /sets/{set}.",
      method: "GET",
      path: "/sets/{set}",
      operationId: "get_sets_set",
      inputSchema: setSchema,
      handler: (input) => run(setSchema, input, async (parsed) => client.getSet(parsed.set)),
    },
    {
      name: "get_set_card",
      description: "Get one card of a set by local id from GET /sets/{set}/{cardLocalId}.",
      method: "GET",
      path: "/sets/{set}/{cardLocalId}",
      operationId: "get_sets_set_cardLocalId",
      inputSchema: setCardSchema,
      handler: (input) =>
        run(setCardSchema, input, async (parsed) =>
          client.getSetCard(parsed.set, parsed.cardLocalId)
        ),
    },
    {
      name: "list_stages",
      description: "List every possible Pokémon stage from GET /stages.",
      method: "GET",
      path: "/stages",
      operationId: "get_stages",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listStages()),
    },
    {
      name: "get_stage",
      description: "Get every card of a stage from GET /stages/{stage}.",
      method: "GET",
      path: "/stages/{stage}",
      operationId: "get_stages_stage",
      inputSchema: stageSchema,
      handler: (input) =>
        run(stageSchema, input, async (parsed) => client.getStage(parsed.stage)),
    },
    {
      name: "list_suffixes",
      description: "List every card suffix from GET /suffixes.",
      method: "GET",
      path: "/suffixes",
      operationId: "get_suffixes",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listSuffixes()),
    },
    {
      name: "get_suffix",
      description: "Get every card of a suffix from GET /suffixes/{suffix}.",
      method: "GET",
      path: "/suffixes/{suffix}",
      operationId: "get_suffixes_suffix",
      inputSchema: suffixSchema,
      handler: (input) =>
        run(suffixSchema, input, async (parsed) => client.getSuffix(parsed.suffix)),
    },
    {
      name: "list_trainer_types",
      description: "List the different trainer types from GET /trainer-types.",
      method: "GET",
      path: "/trainer-types",
      operationId: "get_trainer_types",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listTrainerTypes()),
    },
    {
      name: "get_trainer_type",
      description: "Get the cards of a trainer type from GET /trainer-types/{trainer-type}.",
      method: "GET",
      path: "/trainer-types/{trainer-type}",
      operationId: "get_trainer_types_trainer_type",
      inputSchema: trainerTypeSchema,
      handler: (input) =>
        run(trainerTypeSchema, input, async (parsed) => client.getTrainerType(parsed.trainerType)),
    },
    {
      name: "list_types",
      description: "List every possible card type from GET /types.",
      method: "GET",
      path: "/types",
      operationId: "get_types",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listTypes()),
    },
    {
      name: "get_type",
      description: "Get the cards of a type from GET /types/{type}.",
      method: "GET",
      path: "/types/{type}",
      operationId: "get_types_type",
      inputSchema: typeSchema,
      handler: (input) => run(typeSchema, input, async (parsed) => client.getType(parsed.type)),
    },
    {
      name: "list_variants",
      description: "List the different print variants from GET /variants.",
      method: "GET",
      path: "/variants",
      operationId: "get_variants",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async () => client.listVariants()),
    },
    {
      name: "get_variant",
      description: "Get the cards available in a variant from GET /variants/{variant}.",
      method: "GET",
      path: "/variants/{variant}",
      operationId: "get_variants_variant",
      inputSchema: variantSchema,
      handler: (input) =>
        run(variantSchema, input, async (parsed) => client.getVariant(parsed.variant)),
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
