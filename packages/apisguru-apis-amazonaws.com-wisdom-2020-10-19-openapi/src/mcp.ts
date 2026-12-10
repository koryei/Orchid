import { z } from "zod";
import { ApiError, WisdomClient } from "./client";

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

/** Semantic MCP server exposing every operation of Amazon Connect Wisdom. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-wisdom-2020-10-19-openapi";
const SERVER_VERSION = "2020-10-19";

const idSchema = z
  .string()
  .regex(
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$|^arn:[a-z-]*?:wisdom:[a-z0-9-]*?:[0-9]{12}:[a-z-]*?\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}(?:\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})?$/
  )
  .describe("A Wisdom resource identifier: either a UUID or a Wisdom ARN");

const arnSchema = z
  .string()
  .regex(
    /^arn:[a-z-]*?:wisdom:[a-z0-9-]*?:[0-9]{12}:[a-z-]*?\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}(?:\/[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})?$/
  )
  .describe("The Amazon Resource Name (ARN) of the resource");

const nameSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\s_.,-]+/)
  .describe("The resource name");

const descriptionSchema = z
  .string()
  .min(1)
  .max(255)
  .regex(/^[a-zA-Z0-9\s_.,-]+/)
  .describe("The resource description");

const clientTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .optional()
  .describe("Idempotency token for the request");

const tagsSchema = z
  .record(z.string().min(1).max(256))
  .optional()
  .describe("Tags used to organize, track, or control access for the resource");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .optional()
  .describe("The maximum number of results to return per page");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(4096)
  .optional()
  .describe("The token for the next set of results");

const kmsSchema = z
  .object({ kmsKeyId: z.string().min(1).max(4096).optional() })
  .strict()
  .optional()
  .describe("The KMS key used for encryption");

const filterSchema = z
  .object({
    field: z.literal("NAME").describe("The field on which to filter"),
    operator: z.literal("EQUALS").describe("The comparison operator"),
    value: z.string().min(1).max(4096).describe("The desired field value"),
  })
  .strict();

const searchExpressionSchema = z
  .object({ filters: z.array(filterSchema).optional() })
  .strict()
  .describe("The search expression to filter results");

function textResult(data: unknown): McpToolResult {
  const text = data === undefined ? "ok" : typeof data === "string" ? data : JSON.stringify(data);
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

async function runVoid<Schema extends z.ZodTypeAny>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<void>
): Promise<McpToolResult> {
  return run(schema, input, async (parsed) => {
    await execute(parsed);
    return undefined;
  });
}

const createAssistantSchema = z
  .object({
    name: nameSchema,
    type: z.literal("AGENT").describe("The type of assistant"),
    description: descriptionSchema.optional(),
    clientToken: clientTokenSchema,
    tags: tagsSchema,
    serverSideEncryptionConfiguration: kmsSchema,
  })
  .strict();

const listAssistantsSchema = z
  .object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema })
  .strict();

const assistantIdSchema = z.object({ assistantId: idSchema }).strict();

const createAssistantAssociationSchema = z
  .object({
    assistantId: idSchema,
    association: z
      .object({ knowledgeBaseId: z.string().optional() })
      .strict()
      .describe("The identifier of the associated knowledge base"),
    associationType: z.literal("KNOWLEDGE_BASE").describe("The type of association"),
    clientToken: clientTokenSchema,
    tags: tagsSchema,
  })
  .strict();

const listAssistantAssociationsSchema = z
  .object({ assistantId: idSchema, maxResults: maxResultsSchema, nextToken: nextTokenSchema })
  .strict();

const createContentSchema = z
  .object({
    knowledgeBaseId: idSchema,
    name: nameSchema,
    uploadId: z.string().min(1).max(1200).describe("A pointer to the uploaded asset"),
    title: z.string().min(1).max(255).optional().describe("The title of the content"),
    metadata: z.record(z.string().min(1).max(4096)).optional().describe("Attributes metadata"),
    overrideLinkOutUri: z
      .string()
      .min(1)
      .max(4096)
      .optional()
      .describe("The URI to use for the article"),
    clientToken: clientTokenSchema,
    tags: tagsSchema,
  })
  .strict();

const knowledgeBaseIdSchema = z.object({ knowledgeBaseId: idSchema }).strict();

const listContentsSchema = z
  .object({ knowledgeBaseId: idSchema, maxResults: maxResultsSchema, nextToken: nextTokenSchema })
  .strict();

const createKnowledgeBaseSchema = z
  .object({
    name: nameSchema,
    knowledgeBaseType: z
      .enum(["EXTERNAL", "CUSTOM"])
      .describe("The type of knowledge base"),
    description: descriptionSchema.optional(),
    clientToken: clientTokenSchema,
    tags: tagsSchema,
    renderingConfiguration: z
      .object({ templateUri: z.string().min(1).max(4096).optional() })
      .strict()
      .optional(),
    serverSideEncryptionConfiguration: kmsSchema,
    sourceConfiguration: z
      .object({
        appIntegrations: z
          .object({
            appIntegrationArn: z.string().min(1).max(2048),
            objectFields: z.array(z.string().min(1).max(4096)).min(1).max(100).optional(),
          })
          .strict()
          .optional(),
      })
      .strict()
      .optional(),
  })
  .strict();

const listKnowledgeBasesSchema = z
  .object({ maxResults: maxResultsSchema, nextToken: nextTokenSchema })
  .strict();

const createSessionSchema = z
  .object({
    assistantId: idSchema,
    name: nameSchema,
    description: descriptionSchema.optional(),
    clientToken: clientTokenSchema,
    tags: tagsSchema,
  })
  .strict();

const contentIdSchema = z.object({ knowledgeBaseId: idSchema, contentId: idSchema }).strict();

const updateContentSchema = z
  .object({
    knowledgeBaseId: idSchema,
    contentId: idSchema,
    title: z.string().min(1).max(255).optional(),
    metadata: z.record(z.string().min(1).max(4096)).optional(),
    overrideLinkOutUri: z.string().min(1).max(4096).optional(),
    removeOverrideLinkOutUri: z.boolean().optional(),
    revisionId: z.string().min(1).max(4096).optional(),
    uploadId: z.string().min(1).max(1200).optional(),
  })
  .strict();

const sessionIdSchema = z.object({ assistantId: idSchema, sessionId: idSchema }).strict();

const getRecommendationsSchema = z
  .object({
    assistantId: idSchema,
    sessionId: idSchema,
    maxResults: maxResultsSchema,
    waitTimeSeconds: z
      .number()
      .int()
      .min(0)
      .max(20)
      .optional()
      .describe("Seconds to wait for a recommendation to become available"),
  })
  .strict();

const listTagsSchema = z.object({ resourceArn: arnSchema }).strict();

const tagResourceSchema = z
  .object({
    resourceArn: arnSchema,
    tags: z.record(z.string().min(1).max(256)).describe("The tags to add to the resource"),
  })
  .strict();

const notifyRecommendationsSchema = z
  .object({
    assistantId: idSchema,
    sessionId: idSchema,
    recommendationIds: z
      .array(z.string().min(1))
      .min(1)
      .describe("The identifiers of the recommendations"),
  })
  .strict();

const queryAssistantSchema = z
  .object({
    assistantId: idSchema,
    queryText: z.string().min(1).describe("The text to search for"),
    maxResults: maxResultsSchema,
    nextToken: nextTokenSchema,
  })
  .strict();

const updateTemplateUriSchema = z
  .object({
    knowledgeBaseId: idSchema,
    templateUri: z.string().min(1).max(4096).describe("The template URI to update"),
  })
  .strict();

const searchContentSchema = z
  .object({
    knowledgeBaseId: idSchema,
    searchExpression: searchExpressionSchema,
    maxResults: maxResultsSchema,
    nextToken: nextTokenSchema,
  })
  .strict();

const searchSessionsSchema = z
  .object({
    assistantId: idSchema,
    searchExpression: searchExpressionSchema,
    maxResults: maxResultsSchema,
    nextToken: nextTokenSchema,
  })
  .strict();

const startContentUploadSchema = z
  .object({
    knowledgeBaseId: idSchema,
    contentType: z
      .string()
      .regex(
        /^(text\/(plain|html))|(application\/(pdf|vnd\.openxmlformats-officedocument\.wordprocessingml\.document))|(application\/x\.wisdom-json;source=(salesforce|servicenow|zendesk))$/
      )
      .describe("The type of content to upload"),
  })
  .strict();

const untagResourceSchema = z
  .object({
    resourceArn: arnSchema,
    tagKeys: z
      .array(z.string().min(1).max(128))
      .min(1)
      .max(50)
      .describe("The tag keys to remove from the resource"),
  })
  .strict();

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: WisdomClient): readonly McpTool[] {
  return [
    {
      name: "create_assistant",
      description:
        "Create an Amazon Connect Wisdom assistant that agents use to search connected repositories (POST /assistants).",
      method: "POST",
      path: "/assistants",
      operationId: "CreateAssistant",
      inputSchema: createAssistantSchema,
      handler: (input) =>
        run(createAssistantSchema, input, (parsed) => client.createAssistant(parsed)),
    },
    {
      name: "list_assistants",
      description: "List the assistants in the account with pagination (GET /assistants).",
      method: "GET",
      path: "/assistants",
      operationId: "ListAssistants",
      inputSchema: listAssistantsSchema,
      handler: (input) => run(listAssistantsSchema, input, (parsed) => client.listAssistants(parsed)),
    },
    {
      name: "create_assistant_association",
      description:
        "Associate an assistant with a knowledge base (POST /assistants/{assistantId}/associations).",
      method: "POST",
      path: "/assistants/{assistantId}/associations",
      operationId: "CreateAssistantAssociation",
      inputSchema: createAssistantAssociationSchema,
      handler: (input) =>
        run(createAssistantAssociationSchema, input, (parsed) =>
          client.createAssistantAssociation(parsed)
        ),
    },
    {
      name: "list_assistant_associations",
      description:
        "List the associations of an assistant (GET /assistants/{assistantId}/associations).",
      method: "GET",
      path: "/assistants/{assistantId}/associations",
      operationId: "ListAssistantAssociations",
      inputSchema: listAssistantAssociationsSchema,
      handler: (input) =>
        run(listAssistantAssociationsSchema, input, (parsed) =>
          client.listAssistantAssociations(parsed)
        ),
    },
    {
      name: "create_content",
      description:
        "Create content in a knowledge base from a prior upload (POST /knowledgeBases/{knowledgeBaseId}/contents).",
      method: "POST",
      path: "/knowledgeBases/{knowledgeBaseId}/contents",
      operationId: "CreateContent",
      inputSchema: createContentSchema,
      handler: (input) => run(createContentSchema, input, (parsed) => client.createContent(parsed)),
    },
    {
      name: "list_contents",
      description:
        "List the content of a knowledge base (GET /knowledgeBases/{knowledgeBaseId}/contents).",
      method: "GET",
      path: "/knowledgeBases/{knowledgeBaseId}/contents",
      operationId: "ListContents",
      inputSchema: listContentsSchema,
      handler: (input) => run(listContentsSchema, input, (parsed) => client.listContents(parsed)),
    },
    {
      name: "create_knowledge_base",
      description:
        "Create a CUSTOM or EXTERNAL knowledge base (POST /knowledgeBases).",
      method: "POST",
      path: "/knowledgeBases",
      operationId: "CreateKnowledgeBase",
      inputSchema: createKnowledgeBaseSchema,
      handler: (input) =>
        run(createKnowledgeBaseSchema, input, (parsed) => client.createKnowledgeBase(parsed)),
    },
    {
      name: "list_knowledge_bases",
      description: "List the knowledge bases (GET /knowledgeBases).",
      method: "GET",
      path: "/knowledgeBases",
      operationId: "ListKnowledgeBases",
      inputSchema: listKnowledgeBasesSchema,
      handler: (input) =>
        run(listKnowledgeBasesSchema, input, (parsed) => client.listKnowledgeBases(parsed)),
    },
    {
      name: "create_session",
      description:
        "Create a contextual session used for generating recommendations (POST /assistants/{assistantId}/sessions).",
      method: "POST",
      path: "/assistants/{assistantId}/sessions",
      operationId: "CreateSession",
      inputSchema: createSessionSchema,
      handler: (input) => run(createSessionSchema, input, (parsed) => client.createSession(parsed)),
    },
    {
      name: "delete_assistant",
      description: "Delete an assistant (DELETE /assistants/{assistantId}).",
      method: "DELETE",
      path: "/assistants/{assistantId}",
      operationId: "DeleteAssistant",
      inputSchema: assistantIdSchema,
      handler: (input) =>
        runVoid(assistantIdSchema, input, (parsed) => client.deleteAssistant(parsed)),
    },
    {
      name: "get_assistant",
      description: "Retrieve information about an assistant (GET /assistants/{assistantId}).",
      method: "GET",
      path: "/assistants/{assistantId}",
      operationId: "GetAssistant",
      inputSchema: assistantIdSchema,
      handler: (input) => run(assistantIdSchema, input, (parsed) => client.getAssistant(parsed)),
    },
    {
      name: "delete_assistant_association",
      description:
        "Delete an assistant association (DELETE /assistants/{assistantId}/associations/{assistantAssociationId}).",
      method: "DELETE",
      path: "/assistants/{assistantId}/associations/{assistantAssociationId}",
      operationId: "DeleteAssistantAssociation",
      inputSchema: z
        .object({ assistantId: idSchema, assistantAssociationId: idSchema })
        .strict(),
      handler: (input) =>
        runVoid(
          z.object({ assistantId: idSchema, assistantAssociationId: idSchema }).strict(),
          input,
          (parsed) => client.deleteAssistantAssociation(parsed)
        ),
    },
    {
      name: "get_assistant_association",
      description:
        "Retrieve an assistant association (GET /assistants/{assistantId}/associations/{assistantAssociationId}).",
      method: "GET",
      path: "/assistants/{assistantId}/associations/{assistantAssociationId}",
      operationId: "GetAssistantAssociation",
      inputSchema: z
        .object({ assistantId: idSchema, assistantAssociationId: idSchema })
        .strict(),
      handler: (input) =>
        run(
          z.object({ assistantId: idSchema, assistantAssociationId: idSchema }).strict(),
          input,
          (parsed) => client.getAssistantAssociation(parsed)
        ),
    },
    {
      name: "delete_content",
      description:
        "Delete content from a knowledge base (DELETE /knowledgeBases/{knowledgeBaseId}/contents/{contentId}).",
      method: "DELETE",
      path: "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
      operationId: "DeleteContent",
      inputSchema: contentIdSchema,
      handler: (input) => runVoid(contentIdSchema, input, (parsed) => client.deleteContent(parsed)),
    },
    {
      name: "get_content",
      description:
        "Retrieve content with a pre-signed download URL (GET /knowledgeBases/{knowledgeBaseId}/contents/{contentId}).",
      method: "GET",
      path: "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
      operationId: "GetContent",
      inputSchema: contentIdSchema,
      handler: (input) => run(contentIdSchema, input, (parsed) => client.getContent(parsed)),
    },
    {
      name: "update_content",
      description:
        "Update content metadata, title or upload (POST /knowledgeBases/{knowledgeBaseId}/contents/{contentId}).",
      method: "POST",
      path: "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}",
      operationId: "UpdateContent",
      inputSchema: updateContentSchema,
      handler: (input) => run(updateContentSchema, input, (parsed) => client.updateContent(parsed)),
    },
    {
      name: "delete_knowledge_base",
      description: "Delete a knowledge base (DELETE /knowledgeBases/{knowledgeBaseId}).",
      method: "DELETE",
      path: "/knowledgeBases/{knowledgeBaseId}",
      operationId: "DeleteKnowledgeBase",
      inputSchema: knowledgeBaseIdSchema,
      handler: (input) =>
        runVoid(knowledgeBaseIdSchema, input, (parsed) => client.deleteKnowledgeBase(parsed)),
    },
    {
      name: "get_knowledge_base",
      description: "Retrieve a knowledge base (GET /knowledgeBases/{knowledgeBaseId}).",
      method: "GET",
      path: "/knowledgeBases/{knowledgeBaseId}",
      operationId: "GetKnowledgeBase",
      inputSchema: knowledgeBaseIdSchema,
      handler: (input) =>
        run(knowledgeBaseIdSchema, input, (parsed) => client.getKnowledgeBase(parsed)),
    },
    {
      name: "get_content_summary",
      description:
        "Retrieve summary information about content (GET /knowledgeBases/{knowledgeBaseId}/contents/{contentId}/summary).",
      method: "GET",
      path: "/knowledgeBases/{knowledgeBaseId}/contents/{contentId}/summary",
      operationId: "GetContentSummary",
      inputSchema: contentIdSchema,
      handler: (input) => run(contentIdSchema, input, (parsed) => client.getContentSummary(parsed)),
    },
    {
      name: "get_recommendations",
      description:
        "Retrieve recommendations for a session, optionally long-polling (GET /assistants/{assistantId}/sessions/{sessionId}/recommendations).",
      method: "GET",
      path: "/assistants/{assistantId}/sessions/{sessionId}/recommendations",
      operationId: "GetRecommendations",
      inputSchema: getRecommendationsSchema,
      handler: (input) =>
        run(getRecommendationsSchema, input, (parsed) => client.getRecommendations(parsed)),
    },
    {
      name: "get_session",
      description:
        "Retrieve a session (GET /assistants/{assistantId}/sessions/{sessionId}).",
      method: "GET",
      path: "/assistants/{assistantId}/sessions/{sessionId}",
      operationId: "GetSession",
      inputSchema: sessionIdSchema,
      handler: (input) => run(sessionIdSchema, input, (parsed) => client.getSession(parsed)),
    },
    {
      name: "list_tags_for_resource",
      description: "List the tags of a resource (GET /tags/{resourceArn}).",
      method: "GET",
      path: "/tags/{resourceArn}",
      operationId: "ListTagsForResource",
      inputSchema: listTagsSchema,
      handler: (input) =>
        run(listTagsSchema, input, (parsed) => client.listTagsForResource(parsed)),
    },
    {
      name: "tag_resource",
      description: "Add tags to a resource (POST /tags/{resourceArn}).",
      method: "POST",
      path: "/tags/{resourceArn}",
      operationId: "TagResource",
      inputSchema: tagResourceSchema,
      handler: (input) => runVoid(tagResourceSchema, input, (parsed) => client.tagResource(parsed)),
    },
    {
      name: "notify_recommendations_received",
      description:
        "Remove recommendations from the newly available queue (POST /assistants/{assistantId}/sessions/{sessionId}/recommendations/notify).",
      method: "POST",
      path: "/assistants/{assistantId}/sessions/{sessionId}/recommendations/notify",
      operationId: "NotifyRecommendationsReceived",
      inputSchema: notifyRecommendationsSchema,
      handler: (input) =>
        run(notifyRecommendationsSchema, input, (parsed) =>
          client.notifyRecommendationsReceived(parsed)
        ),
    },
    {
      name: "query_assistant",
      description:
        "Perform a manual search against an assistant (POST /assistants/{assistantId}/query).",
      method: "POST",
      path: "/assistants/{assistantId}/query",
      operationId: "QueryAssistant",
      inputSchema: queryAssistantSchema,
      handler: (input) =>
        run(queryAssistantSchema, input, (parsed) => client.queryAssistant(parsed)),
    },
    {
      name: "remove_knowledge_base_template_uri",
      description:
        "Remove the URI template from a knowledge base (DELETE /knowledgeBases/{knowledgeBaseId}/templateUri).",
      method: "DELETE",
      path: "/knowledgeBases/{knowledgeBaseId}/templateUri",
      operationId: "RemoveKnowledgeBaseTemplateUri",
      inputSchema: knowledgeBaseIdSchema,
      handler: (input) =>
        runVoid(knowledgeBaseIdSchema, input, (parsed) =>
          client.removeKnowledgeBaseTemplateUri(parsed)
        ),
    },
    {
      name: "update_knowledge_base_template_uri",
      description:
        "Update the URI template of a knowledge base (POST /knowledgeBases/{knowledgeBaseId}/templateUri).",
      method: "POST",
      path: "/knowledgeBases/{knowledgeBaseId}/templateUri",
      operationId: "UpdateKnowledgeBaseTemplateUri",
      inputSchema: updateTemplateUriSchema,
      handler: (input) =>
        run(updateTemplateUriSchema, input, (parsed) =>
          client.updateKnowledgeBaseTemplateUri(parsed)
        ),
    },
    {
      name: "search_content",
      description:
        "Search content in a knowledge base (POST /knowledgeBases/{knowledgeBaseId}/search).",
      method: "POST",
      path: "/knowledgeBases/{knowledgeBaseId}/search",
      operationId: "SearchContent",
      inputSchema: searchContentSchema,
      handler: (input) =>
        run(searchContentSchema, input, (parsed) => client.searchContent(parsed)),
    },
    {
      name: "search_sessions",
      description: "Search sessions of an assistant (POST /assistants/{assistantId}/searchSessions).",
      method: "POST",
      path: "/assistants/{assistantId}/searchSessions",
      operationId: "SearchSessions",
      inputSchema: searchSessionsSchema,
      handler: (input) =>
        run(searchSessionsSchema, input, (parsed) => client.searchSessions(parsed)),
    },
    {
      name: "start_content_upload",
      description:
        "Get a pre-signed URL to upload content (POST /knowledgeBases/{knowledgeBaseId}/upload).",
      method: "POST",
      path: "/knowledgeBases/{knowledgeBaseId}/upload",
      operationId: "StartContentUpload",
      inputSchema: startContentUploadSchema,
      handler: (input) =>
        run(startContentUploadSchema, input, (parsed) => client.startContentUpload(parsed)),
    },
    {
      name: "untag_resource",
      description: "Remove tags from a resource (DELETE /tags/{resourceArn}#tagKeys).",
      method: "DELETE",
      path: "/tags/{resourceArn}#tagKeys",
      operationId: "UntagResource",
      inputSchema: untagResourceSchema,
      handler: (input) =>
        runVoid(untagResourceSchema, input, (parsed) => client.untagResource(parsed)),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: WisdomClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new WisdomClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new WisdomClient());
