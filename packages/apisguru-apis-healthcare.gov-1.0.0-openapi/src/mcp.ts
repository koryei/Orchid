import { z } from "zod";
import {
  HealthcareClient,
  type ArticlesList,
  type BlogList,
  type BlogPage,
  type ClientOptions,
  type GlossaryList,
  type GlossaryPage,
  type Page,
  type QuestionPage,
  type QuestionsList,
  type StatePage,
  type StatesList,
  type TopicsList,
} from "./client.js";

/** Media type extension accepted by the content API; omitting it returns HTML. */
export const MediaTypeExtensionSchema = z
  .enum([".json"])
  .optional()
  .describe('Media type extension. Use ".json" for JSON output; omit to receive HTML.');

export const PageNameSchema = z
  .string()
  .min(1)
  .describe("Slug of the content page, for example 'how-to-enroll'.");

export const StateNameSchema = z
  .string()
  .min(1)
  .describe("Slug of the state page, for example 'california'.");

export const ListQueryInput = z
  .object({ mediaTypeExtension: MediaTypeExtensionSchema })
  .strict();

export const PageQueryInput = z
  .object({ pageName: PageNameSchema, mediaTypeExtension: MediaTypeExtensionSchema })
  .strict();

export const StateQueryInput = z
  .object({ stateName: StateNameSchema, mediaTypeExtension: MediaTypeExtensionSchema })
  .strict();

export type ListQuery = z.infer<typeof ListQueryInput>;
export type PageQuery = z.infer<typeof PageQueryInput>;
export type StateQuery = z.infer<typeof StateQueryInput>;

export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolDefinition<TInput extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: TInput;
  readonly invoke: (input: z.infer<TInput>, client: HealthcareClient) => Promise<unknown>;
}

function buildTool<TInput extends z.ZodTypeAny>(
  definition: ToolDefinition<TInput>,
  client: HealthcareClient
): McpTool {
  return {
    name: definition.name,
    description: definition.description,
    method: "GET",
    path: definition.path,
    operationId: definition.operationId,
    inputSchema: definition.inputSchema,
    handler: async (input: unknown): Promise<unknown> => {
      const parsed = definition.inputSchema.parse(input);
      return definition.invoke(parsed, client);
    },
  };
}

/**
 * Builds the semantic MCP tool set for the Healthcare.gov content API.
 * Every tool validates its input with a strict Zod schema before calling the SDK.
 */
export function createMcpTools(options: ClientOptions = {}): McpTool[] {
  const client = new HealthcareClient(options);
  return [
    buildTool(
      {
        name: "list_articles",
        description: "List every healthcare.gov article with its categories, topics and metadata.",
        path: "/api/articles{mediaTypeExtension}",
        operationId: "getArticles",
        inputSchema: ListQueryInput,
        invoke: (input): Promise<ArticlesList> => client.getArticles(input),
      },
      client
    ),
    buildTool(
      {
        name: "list_blog_posts",
        description: "List healthcare.gov blog posts grouped by category.",
        path: "/api/blog{mediaTypeExtension}",
        operationId: "getBlog",
        inputSchema: ListQueryInput,
        invoke: (input): Promise<BlogList> => client.getBlog(input),
      },
      client
    ),
    buildTool(
      {
        name: "list_glossary_terms",
        description: "List every glossary term with definitions and tags.",
        path: "/api/glossary{mediaTypeExtension}",
        operationId: "getGlossary",
        inputSchema: ListQueryInput,
        invoke: (input): Promise<GlossaryList> => client.getGlossary(input),
      },
      client
    ),
    buildTool(
      {
        name: "list_questions",
        description: "List frequently asked questions with answers and tags.",
        path: "/api/questions{mediaTypeExtension}",
        operationId: "getQuestions",
        inputSchema: ListQueryInput,
        invoke: (input): Promise<QuestionsList> => client.getQuestions(input),
      },
      client
    ),
    buildTool(
      {
        name: "list_states",
        description: "List state-specific marketplace pages.",
        path: "/api/states{mediaTypeExtension}",
        operationId: "getStates",
        inputSchema: ListQueryInput,
        invoke: (input): Promise<StatesList> => client.getStates(input),
      },
      client
    ),
    buildTool(
      {
        name: "list_topics",
        description: "List healthcare topics with article ordering metadata.",
        path: "/api/topics{mediaTypeExtension}",
        operationId: "getTopics",
        inputSchema: ListQueryInput,
        invoke: (input): Promise<TopicsList> => client.getTopics(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_blog_post",
        description: "Fetch a single blog post by page name.",
        path: "/blog/{pageName}{mediaTypeExtension}",
        operationId: "getBlogPage",
        inputSchema: PageQueryInput,
        invoke: (input): Promise<BlogPage> => client.getBlogPage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_spanish_blog_post",
        description: "Fetch a single Spanish-language blog post by page name.",
        path: "/es/blog/{pageName}{mediaTypeExtension}",
        operationId: "getSpanishBlogPage",
        inputSchema: PageQueryInput,
        invoke: (input): Promise<BlogPage> => client.getSpanishBlogPage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_spanish_glossary_term",
        description: "Fetch a single Spanish-language glossary term by page name.",
        path: "/es/glossary/{pageName}{mediaTypeExtension}",
        operationId: "getSpanishGlossaryPage",
        inputSchema: PageQueryInput,
        invoke: (input): Promise<GlossaryPage> => client.getSpanishGlossaryPage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_spanish_question",
        description: "Fetch a single Spanish-language question page by page name.",
        path: "/es/question/{pageName}{mediaTypeExtension}",
        operationId: "getSpanishQuestionPage",
        inputSchema: PageQueryInput,
        invoke: (input): Promise<QuestionPage> => client.getSpanishQuestionPage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_spanish_page",
        description: "Fetch a single Spanish-language content page by page name.",
        path: "/es/{pageName}{mediaTypeExtension}",
        operationId: "getSpanishPage",
        inputSchema: PageQueryInput,
        invoke: (input): Promise<Page> => client.getSpanishPage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_spanish_state_page",
        description: "Fetch a Spanish-language state page by state name.",
        path: "/es/{stateName}{mediaTypeExtension}",
        operationId: "getSpanishStatePage",
        inputSchema: StateQueryInput,
        invoke: (input): Promise<StatePage> => client.getSpanishStatePage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_glossary_term",
        description: "Fetch a single glossary term by page name.",
        path: "/glossary/{pageName}{mediaTypeExtension}",
        operationId: "getGlossaryPage",
        inputSchema: PageQueryInput,
        invoke: (input): Promise<GlossaryPage> => client.getGlossaryPage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_question",
        description: "Fetch a single question page by page name.",
        path: "/question/{pageName}{mediaTypeExtension}",
        operationId: "getQuestionPage",
        inputSchema: PageQueryInput,
        invoke: (input): Promise<QuestionPage> => client.getQuestionPage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_page",
        description: "Fetch a single content page by page name.",
        path: "/{pageName}{mediaTypeExtension}",
        operationId: "getPage",
        inputSchema: PageQueryInput,
        invoke: (input): Promise<Page> => client.getPage(input),
      },
      client
    ),
    buildTool(
      {
        name: "get_state_page",
        description: "Fetch a state page by state name.",
        path: "/{stateName}{mediaTypeExtension}",
        operationId: "getStatePage",
        inputSchema: StateQueryInput,
        invoke: (input): Promise<StatePage> => client.getStatePage(input),
      },
      client
    ),
  ];
}

export const MCP_TOOLS: readonly McpTool[] = createMcpTools();

export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
