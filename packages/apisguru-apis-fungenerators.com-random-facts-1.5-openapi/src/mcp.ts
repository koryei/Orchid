import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type CategoriesResponse,
  type EventResponse,
  type FactOfTheDayCategoriesResponse,
  type FactOfTheDayResponse,
  type FactResponse,
  type MutationResponse,
  type NumberFactResponse,
  type PersonListResponse,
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

/** Semantic MCP server exposing every operation of the Facts API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-fungenerators.com-random-facts-1.5-openapi";
const SERVER_VERSION = "1.5.0";

const idSchema = z.string().min(1).max(250).describe("Fact identifier");

const categorySchema = z
  .string()
  .min(1)
  .max(120)
  .optional()
  .describe("Fact category, e.g. science");

const subcategorySchema = z
  .string()
  .min(1)
  .max(120)
  .optional()
  .describe("Fact sub category, e.g. radio-waves");

const factSchema = z.object({
  content: z
    .string()
    .min(1)
    .max(4000)
    .describe("Fact text to store in the private collection"),
  category: z.string().min(1).max(120).describe("Category of the fact"),
  subcategory: z.string().min(1).max(120).describe("Sub category of the fact"),
  tags: z.string().min(1).max(400).describe("Comma separated tags"),
});

const startSchema = z
  .number()
  .int()
  .min(0)
  .optional()
  .describe("Pagination start offset");

const numberSchema = z.number().int().describe("Number to describe");

const monthSchema = z
  .string()
  .regex(/^(?:[1-9]|1[0-2])$/)
  .optional()
  .describe("Month (1-12), defaults to the current month");

const daySchema = z
  .string()
  .regex(/^(?:[1-9]|[12][0-9]|3[01])$/)
  .optional()
  .describe("Day of the month, defaults to today");

const querySchema = z.string().min(1).max(250).optional().describe("Text to search for in the facts");

const deleteFactInput = z.object({ id: idSchema }).strict();

const getFactInput = z.object({ id: idSchema.optional() }).strict();

const addFactInput = factSchema.strict();

const listCategoriesInput = z.object({ start: startSchema }).strict();

const factOfTheDayInput = z.object({ category: categorySchema }).strict();

const noInput = z.object({}).strict();

const numberFactInput = z.object({ number: numberSchema }).strict();

const onThisDayInput = z.object({ month: monthSchema, day: daySchema }).strict();

const randomFactInput = z.object({ category: categorySchema, subcategory: subcategorySchema }).strict();

const searchFactsInput = z
  .object({ query: querySchema, category: categorySchema, subcategory: subcategorySchema })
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
      name: "delete_fact",
      description:
        "Delete a stored fact from the private collection by its identifier (DELETE /fact).",
      method: "DELETE",
      path: "/fact",
      operationId: "deleteFact",
      inputSchema: deleteFactInput,
      handler: (input) =>
        run(deleteFactInput, input, (parsed): Promise<MutationResponse> => client.deleteFact(parsed.id)),
    },
    {
      name: "get_fact",
      description: "Fetch a stored fact together with its category metadata by id (GET /fact).",
      method: "GET",
      path: "/fact",
      operationId: "getFact",
      inputSchema: getFactInput,
      handler: (input) =>
        run(getFactInput, input, (parsed): Promise<FactResponse> => client.getFact({ id: parsed.id })),
    },
    {
      name: "add_fact",
      description:
        "Store a new fact in the private collection with a category, sub category and tags (PUT /fact).",
      method: "PUT",
      path: "/fact",
      operationId: "addFact",
      inputSchema: addFactInput,
      handler: (input) =>
        run(addFactInput, input, (parsed): Promise<MutationResponse> =>
          client.addFact({
            fact: parsed.content,
            category: parsed.category,
            subcategory: parsed.subcategory,
            tags: parsed.tags,
          })
        ),
    },
    {
      name: "list_fact_categories",
      description: "List fact categories available for the random fact endpoints (GET /fact/categories).",
      method: "GET",
      path: "/fact/categories",
      operationId: "listCategories",
      inputSchema: listCategoriesInput,
      handler: (input) =>
        run(listCategoriesInput, input, (parsed): Promise<CategoriesResponse> =>
          client.listCategories({ start: parsed.start })
        ),
    },
    {
      name: "get_fact_of_the_day",
      description:
        "Get the daily refreshed fact of the day for a category returned by /fact/fod/categories (GET /fact/fod).",
      method: "GET",
      path: "/fact/fod",
      operationId: "getFactOfTheDay",
      inputSchema: factOfTheDayInput,
      handler: (input) =>
        run(factOfTheDayInput, input, (parsed): Promise<FactOfTheDayResponse> =>
          client.getFactOfTheDay({ category: parsed.category })
        ),
    },
    {
      name: "list_fact_of_the_day_categories",
      description: "List the supported fact of the day categories (GET /fact/fod/categories).",
      method: "GET",
      path: "/fact/fod/categories",
      operationId: "listFactOfTheDayCategories",
      inputSchema: noInput,
      handler: (input) =>
        run(noInput, input, (): Promise<FactOfTheDayCategoriesResponse> =>
          client.listFactOfTheDayCategories()
        ),
    },
    {
      name: "get_number_fact",
      description: "Get a random interesting fact about a number (GET /fact/numbers).",
      method: "GET",
      path: "/fact/numbers",
      operationId: "getNumberFact",
      inputSchema: numberFactInput,
      handler: (input) =>
        run(numberFactInput, input, (parsed): Promise<NumberFactResponse> =>
          client.getNumberFact({ number: parsed.number })
        ),
    },
    {
      name: "get_born_on_this_day",
      description:
        "Return a famous or relatively famous person born on a given day and month (GET /fact/onthisday/born).",
      method: "GET",
      path: "/fact/onthisday/born",
      operationId: "getBornOnThisDay",
      inputSchema: onThisDayInput,
      handler: (input) =>
        run(onThisDayInput, input, (parsed): Promise<PersonListResponse> =>
          client.getBornOnThisDay({ month: parsed.month, day: parsed.day })
        ),
    },
    {
      name: "get_died_on_this_day",
      description:
        "Return a famous or relatively famous person who died on a given day and month (GET /fact/onthisday/died).",
      method: "GET",
      path: "/fact/onthisday/died",
      operationId: "getDiedOnThisDay",
      inputSchema: onThisDayInput,
      handler: (input) =>
        run(onThisDayInput, input, (parsed): Promise<PersonListResponse> =>
          client.getDiedOnThisDay({ month: parsed.month, day: parsed.day })
        ),
    },
    {
      name: "get_event_on_this_day",
      description:
        "Return a historic event that happened on a given day and month (GET /fact/onthisday/event).",
      method: "GET",
      path: "/fact/onthisday/event",
      operationId: "getEventOnThisDay",
      inputSchema: onThisDayInput,
      handler: (input) =>
        run(onThisDayInput, input, (parsed): Promise<EventResponse> =>
          client.getEventOnThisDay({ month: parsed.month, day: parsed.day })
        ),
    },
    {
      name: "get_random_fact",
      description:
        "Get a random fact for an optional category and sub category (GET /fact/random).",
      method: "GET",
      path: "/fact/random",
      operationId: "getRandomFact",
      inputSchema: randomFactInput,
      handler: (input) =>
        run(randomFactInput, input, (parsed): Promise<FactResponse> =>
          client.getRandomFact({ category: parsed.category, subcategory: parsed.subcategory })
        ),
    },
    {
      name: "search_facts",
      description:
        "Search facts containing the query text, optionally narrowed by category and sub category (GET /fact/search).",
      method: "GET",
      path: "/fact/search",
      operationId: "searchFacts",
      inputSchema: searchFactsInput,
      handler: (input) =>
        run(searchFactsInput, input, (parsed): Promise<FactResponse> =>
          client.searchFacts({
            query: parsed.query,
            category: parsed.category,
            subcategory: parsed.subcategory,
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

export type {
  CategoriesResponse,
  EventResponse,
  FactOfTheDayCategoriesResponse,
  FactOfTheDayResponse,
  FactResponse,
  MutationResponse,
  NumberFactResponse,
  PersonListResponse,
};
