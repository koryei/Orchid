import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ConstraintPermutations,
  type DataAvailability,
  type DataValues,
  type EntityLookup,
  type EntityRelationships,
  type MapCreation,
  type SearchDatasets,
  type SearchQuestions,
  type Suggestions,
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

/** Semantic MCP server exposing every operation of the ODN API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-opendatanetwork.com-1.0.0-openapi";
const SERVER_VERSION = "1.0.0";

const appTokenSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Socrata application token sent as the app_token query parameter");

const entityIdSchema = z.string().min(1).describe("Comma separated list of entity IDs, e.g. 0100000US,0400000US53");

const variableSchema = z
  .string()
  .min(1)
  .describe("Variable ID (or topic / dataset ID), e.g. demographics.population.count");

const limitSchema = z.number().int().min(0).max(50_000).optional().describe("Maximum number of results to return");

const offsetSchema = z.number().int().min(0).optional().describe("Number of results to skip (pagination)");

const availabilityInputSchema = z.object({ entityId: entityIdSchema, appToken: appTokenSchema }).strict();

const constraintInputSchema = z
  .object({
    variable: z.string().min(1).describe("Full ID of the variable, e.g. demographics.population.count"),
    entityId: entityIdSchema,
    constraint: z.string().min(1).describe("Constraint to use, e.g. year"),
    appToken: appTokenSchema,
  })
  .strict();

const mapInputSchema = z
  .object({
    variable: z.string().min(1).describe("A single variable ID, e.g. demographics.population.count"),
    entityId: z
      .string()
      .min(1)
      .describe("Comma separated list of entity IDs of the same geographic type"),
    constraint: z.string().min(1).optional().describe("Constraint values, e.g. year=2013"),
    appToken: appTokenSchema,
  })
  .strict();

const valuesInputSchema = z
  .object({
    variable: variableSchema,
    entityId: entityIdSchema.optional(),
    forecast: z.number().int().min(0).max(20).optional().describe("Number of steps to forecast (0-20)"),
    describe: z.boolean().optional().describe("Produce a description of the data"),
    format: z.enum(["google"]).optional().describe("Format as a Google Visualizations data table"),
    appToken: appTokenSchema,
  })
  .strict();

const entitiesInputSchema = z
  .object({
    entityId: z.string().min(1).optional().describe("ID of the entity"),
    entityName: z.string().min(1).optional().describe("Name of the entity, e.g. washington"),
    entityType: z.string().min(1).optional().describe("Type of the entity, e.g. region.state"),
    appToken: appTokenSchema,
  })
  .strict();

const relativesInputSchema = z
  .object({
    relation: z
      .enum(["parent", "child", "sibling", "peer"])
      .describe("The type of relation to find"),
    entityId: z.string().min(1).describe("ID of the target entity"),
    variableId: z
      .string()
      .min(1)
      .optional()
      .describe("Only return entities with data for the given variable"),
    limit: z.number().int().min(1).max(1000).optional().describe("Maximum number of entities in each group"),
    appToken: appTokenSchema,
  })
  .strict();

const datasetsInputSchema = z
  .object({
    entityId: z.string().min(1).optional().describe("Entities to use in formulating the query"),
    datasetId: z.string().min(1).optional().describe("Dataset whose search terms are used in the query"),
    limit: limitSchema,
    offset: offsetSchema,
    appToken: appTokenSchema,
  })
  .strict();

const questionsInputSchema = z
  .object({
    query: z.string().min(1).describe("String to search against, e.g. seattle"),
    limit: limitSchema,
    offset: offsetSchema,
    appToken: appTokenSchema,
  })
  .strict();

const suggestionsInputSchema = z
  .object({
    type: z
      .enum(["entity", "category", "publisher", "dataset", "question"])
      .describe("Type of the object to find"),
    query: z.string().min(1).describe("Query to match, e.g. seattl"),
    limit: z.number().int().min(0).max(100).optional().describe("Maximum number of results to return"),
    variableId: z
      .string()
      .min(1)
      .optional()
      .describe("Filter entity suggestions to those with data for this variable"),
    appToken: appTokenSchema,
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
      name: "find_available_data",
      description:
        "Find all available data (topics, datasets and variables) for some entities (GET /data/v1/availability/).",
      method: "GET",
      path: "/data/v1/availability/",
      operationId: "Find all available data for some entities",
      inputSchema: availabilityInputSchema,
      handler: (input) =>
        run(availabilityInputSchema, input, async (parsed): Promise<DataAvailability> =>
          client.getAvailability({ entityId: parsed.entityId, appToken: parsed.appToken })
        ),
    },
    {
      name: "get_constraint_permutations",
      description:
        "Get the constraint permutations (e.g. available years) of a variable for some entities (GET /data/v1/constraint/{variable}).",
      method: "GET",
      path: "/data/v1/constraint/{variable}",
      operationId: "Get constraint permutations for entities",
      inputSchema: constraintInputSchema,
      handler: (input) =>
        run(constraintInputSchema, input, async (parsed): Promise<ConstraintPermutations> =>
          client.getConstraintPermutations(
            parsed.variable,
            { entityId: parsed.entityId, constraint: parsed.constraint, appToken: parsed.appToken }
          )
        ),
    },
    {
      name: "create_map",
      description:
        "Create map data (bounds and summary statistics) for a variable across geographic entities (GET /data/v1/map/new).",
      method: "GET",
      path: "/data/v1/map/new",
      operationId: "Create a map",
      inputSchema: mapInputSchema,
      handler: (input) =>
        run(mapInputSchema, input, async (parsed): Promise<MapCreation> =>
          client.createMap({
            variable: parsed.variable,
            entityId: parsed.entityId,
            constraint: parsed.constraint,
            appToken: parsed.appToken,
          })
        ),
    },
    {
      name: "get_values",
      description:
        "Get aligned time-series values for variables across entities, optionally forecasting (GET /data/v1/values).",
      method: "GET",
      path: "/data/v1/values",
      operationId: "Get values for variables",
      inputSchema: valuesInputSchema,
      handler: (input) =>
        run(valuesInputSchema, input, async (parsed): Promise<DataValues> =>
          client.getValues({
            variable: parsed.variable,
            entityId: parsed.entityId,
            forecast: parsed.forecast,
            describe: parsed.describe,
            format: parsed.format,
            appToken: parsed.appToken,
          })
        ),
    },
    {
      name: "get_entities",
      description:
        "Look up entities by ID, name or type (GET /entity/v1).",
      method: "GET",
      path: "/entity/v1",
      operationId: "Get Entities",
      inputSchema: entitiesInputSchema,
      handler: (input) =>
        run(entitiesInputSchema, input, async (parsed): Promise<EntityLookup> =>
          client.getEntities({
            entityId: parsed.entityId,
            entityName: parsed.entityName,
            entityType: parsed.entityType,
            appToken: parsed.appToken,
          })
        ),
    },
    {
      name: "get_entity_relatives",
      description:
        "Find the relatives (parent, child, sibling or peer) of an entity (GET /entity/v1/{relation}).",
      method: "GET",
      path: "/entity/v1/{relation}",
      operationId: "Find the relatives of an entity",
      inputSchema: relativesInputSchema,
      handler: (input) =>
        run(relativesInputSchema, input, async (parsed): Promise<EntityRelationships> =>
          client.getRelatives(parsed.relation, {
            entityId: parsed.entityId,
            variableId: parsed.variableId,
            limit: parsed.limit,
            appToken: parsed.appToken,
          })
        ),
    },
    {
      name: "search_datasets",
      description:
        "Search the datasets published through the Open Data Network (GET /search/v1/dataset).",
      method: "GET",
      path: "/search/v1/dataset",
      operationId: "Get datasets",
      inputSchema: datasetsInputSchema,
      handler: (input) =>
        run(datasetsInputSchema, input, async (parsed): Promise<SearchDatasets> =>
          client.searchDatasets({
            entityId: parsed.entityId,
            datasetId: parsed.datasetId,
            limit: parsed.limit,
            offset: parsed.offset,
            appToken: parsed.appToken,
          })
        ),
    },
    {
      name: "search_questions",
      description:
        "Search narrative questions a human might ask (GET /search/v1/question).",
      method: "GET",
      path: "/search/v1/question",
      operationId: "Get questions",
      inputSchema: questionsInputSchema,
      handler: (input) =>
        run(questionsInputSchema, input, async (parsed): Promise<SearchQuestions> =>
          client.searchQuestions({
            query: parsed.query,
            limit: parsed.limit,
            offset: parsed.offset,
            appToken: parsed.appToken,
          })
        ),
    },
    {
      name: "get_suggestions",
      description:
        "Autosuggest entities, categories, publishers, datasets or questions (GET /suggest/v1/{type}).",
      method: "GET",
      path: "/suggest/v1/{type}",
      operationId: "Get suggestions",
      inputSchema: suggestionsInputSchema,
      handler: (input) =>
        run(suggestionsInputSchema, input, async (parsed): Promise<Suggestions> =>
          client.getSuggestions(parsed.type, {
            query: parsed.query,
            limit: parsed.limit,
            variableId: parsed.variableId,
            appToken: parsed.appToken,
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
