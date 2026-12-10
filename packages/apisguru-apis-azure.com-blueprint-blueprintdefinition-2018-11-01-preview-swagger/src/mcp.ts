import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Artifact,
  type ArtifactList,
  type Blueprint,
  type BlueprintList,
  type ClientOptions,
  type PublishedBlueprint,
  type PublishedBlueprintList,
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

/** Semantic MCP server exposing every operation of the Azure Blueprints API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-blueprint-blueprintdefinition-2018-11-01-preview-swagger";
const SERVER_VERSION = "2018-11-01-preview";

const scope = z
  .string()
  .min(1)
  .describe(
    "The scope of the resource: a management group ('providers/Microsoft.Management/managementGroups/{id}') or a subscription ('subscriptions/{subscriptionId}')."
  );
const blueprintName = z.string().min(1).describe("Name of the blueprint definition");
const artifactName = z.string().min(1).describe("Name of the blueprint artifact");
const versionId = z.string().min(1).describe("Version of the published blueprint definition");

const metadata = z
  .object({
    description: z.string().max(500).optional(),
    displayName: z.string().max(256).optional(),
    strongType: z.string().max(64).optional(),
  })
  .strict();
const parameterDefinition = z
  .object({
    allowedValues: z.array(z.unknown()).optional(),
    defaultValue: z.unknown().optional(),
    metadata: metadata.optional(),
    type: z.enum(["string", "array", "bool", "int", "object", "secureObject", "secureString"]),
  })
  .strict();
const parametersCollection = z.record(parameterDefinition);
const resourceGroupDefinition = z
  .object({
    dependsOn: z.array(z.string()).optional(),
    location: z.string().max(90).optional(),
    metadata: metadata.optional(),
    name: z.string().min(1).max(90).optional(),
    tags: z.record(z.string()).optional(),
  })
  .strict();
const resourceGroupsCollection = z.record(resourceGroupDefinition);
const statusSchema = z
  .object({
    lastModified: z.string().optional(),
    timeCreated: z.string().optional(),
  })
  .strict();
const sharedProperties = {
  description: z.string().max(500).optional(),
  displayName: z.string().max(256).optional(),
  parameters: parametersCollection.optional(),
  resourceGroups: resourceGroupsCollection.optional(),
  status: statusSchema.optional(),
  targetScope: z.enum(["subscription", "managementGroup"]).optional(),
};
const blueprintProperties = z
  .object({
    ...sharedProperties,
    targetScope: z.enum(["subscription", "managementGroup"]),
    layout: z.record(z.unknown()).optional(),
    versions: z.record(z.unknown()).optional(),
  })
  .strict();
const blueprint = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: blueprintProperties,
  })
  .strict();
const publishedBlueprintProperties = z
  .object({
    ...sharedProperties,
    blueprintName: z.string().optional(),
    changeNotes: z.string().max(500).optional(),
  })
  .strict();
const publishedBlueprint = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: publishedBlueprintProperties,
  })
  .strict();
const artifact = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    kind: z.enum(["template", "roleAssignment", "policyAssignment"]),
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const scopeOnlySchema = z.object({ scope }).strict();
const blueprintKeySchema = z.object({ scope, blueprintName }).strict();
const blueprintWriteSchema = z.object({ scope, blueprintName, body: blueprint }).strict();
const artifactKeySchema = z.object({ scope, blueprintName, artifactName }).strict();
const artifactWriteSchema = z
  .object({ scope, blueprintName, artifactName, body: artifact })
  .strict();
const publishedKeySchema = z.object({ scope, blueprintName, versionId }).strict();
const publishedWriteSchema = z
  .object({ scope, blueprintName, versionId, body: publishedBlueprint })
  .strict();
const publishedArtifactKeySchema = z
  .object({ scope, blueprintName, versionId, artifactName })
  .strict();

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
      name: "blueprints_list",
      description: "List blueprint definitions at a management group or subscription scope.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints",
      operationId: "Blueprints_List",
      inputSchema: scopeOnlySchema,
      handler: (input) =>
        run(scopeOnlySchema, input, async (parsed): Promise<BlueprintList> => client.listBlueprints(parsed.scope)),
    },
    {
      name: "blueprints_delete",
      description: "Delete a blueprint definition.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}",
      operationId: "Blueprints_Delete",
      inputSchema: blueprintKeySchema,
      handler: (input) =>
        run(
          blueprintKeySchema,
          input,
          async (parsed): Promise<Blueprint | undefined> =>
            client.deleteBlueprint(parsed.scope, parsed.blueprintName)
        ),
    },
    {
      name: "blueprints_get",
      description: "Get a blueprint definition.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}",
      operationId: "Blueprints_Get",
      inputSchema: blueprintKeySchema,
      handler: (input) =>
        run(
          blueprintKeySchema,
          input,
          async (parsed): Promise<Blueprint> => client.getBlueprint(parsed.scope, parsed.blueprintName)
        ),
    },
    {
      name: "blueprints_create_or_update",
      description: "Create or update a blueprint definition.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}",
      operationId: "Blueprints_CreateOrUpdate",
      inputSchema: blueprintWriteSchema,
      handler: (input) =>
        run(
          blueprintWriteSchema,
          input,
          async (parsed): Promise<Blueprint> =>
            client.createOrUpdateBlueprint(parsed.scope, parsed.blueprintName, parsed.body as Blueprint)
        ),
    },
    {
      name: "artifacts_list",
      description: "List artifacts for a given blueprint definition.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts",
      operationId: "Artifacts_List",
      inputSchema: blueprintKeySchema,
      handler: (input) =>
        run(
          blueprintKeySchema,
          input,
          async (parsed): Promise<ArtifactList> => client.listArtifacts(parsed.scope, parsed.blueprintName)
        ),
    },
    {
      name: "artifacts_delete",
      description: "Delete a blueprint artifact.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}",
      operationId: "Artifacts_Delete",
      inputSchema: artifactKeySchema,
      handler: (input) =>
        run(
          artifactKeySchema,
          input,
          async (parsed): Promise<Artifact | undefined> =>
            client.deleteArtifact(parsed.scope, parsed.blueprintName, parsed.artifactName)
        ),
    },
    {
      name: "artifacts_get",
      description: "Get a blueprint artifact.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}",
      operationId: "Artifacts_Get",
      inputSchema: artifactKeySchema,
      handler: (input) =>
        run(
          artifactKeySchema,
          input,
          async (parsed): Promise<Artifact> =>
            client.getArtifact(parsed.scope, parsed.blueprintName, parsed.artifactName)
        ),
    },
    {
      name: "artifacts_create_or_update",
      description: "Create or update a blueprint artifact.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/artifacts/{artifactName}",
      operationId: "Artifacts_CreateOrUpdate",
      inputSchema: artifactWriteSchema,
      handler: (input) =>
        run(
          artifactWriteSchema,
          input,
          async (parsed): Promise<Artifact> =>
            client.createOrUpdateArtifact(parsed.scope, parsed.blueprintName, parsed.artifactName, parsed.body as Artifact)
        ),
    },
    {
      name: "published_blueprints_list",
      description: "List published versions of a given blueprint definition.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions",
      operationId: "PublishedBlueprints_List",
      inputSchema: blueprintKeySchema,
      handler: (input) =>
        run(
          blueprintKeySchema,
          input,
          async (parsed): Promise<PublishedBlueprintList> =>
            client.listPublishedBlueprints(parsed.scope, parsed.blueprintName)
        ),
    },
    {
      name: "published_blueprints_delete",
      description: "Delete a published version of a blueprint definition.",
      method: "DELETE",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}",
      operationId: "PublishedBlueprints_Delete",
      inputSchema: publishedKeySchema,
      handler: (input) =>
        run(
          publishedKeySchema,
          input,
          async (parsed): Promise<PublishedBlueprint | undefined> =>
            client.deletePublishedBlueprint(parsed.scope, parsed.blueprintName, parsed.versionId)
        ),
    },
    {
      name: "published_blueprints_get",
      description: "Get a published version of a blueprint definition.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}",
      operationId: "PublishedBlueprints_Get",
      inputSchema: publishedKeySchema,
      handler: (input) =>
        run(
          publishedKeySchema,
          input,
          async (parsed): Promise<PublishedBlueprint> =>
            client.getPublishedBlueprint(parsed.scope, parsed.blueprintName, parsed.versionId)
        ),
    },
    {
      name: "published_blueprints_create",
      description:
        "Publish a new version of the blueprint definition with the latest artifacts. Published blueprint definitions are immutable.",
      method: "PUT",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}",
      operationId: "PublishedBlueprints_Create",
      inputSchema: publishedWriteSchema,
      handler: (input) =>
        run(
          publishedWriteSchema,
          input,
          async (parsed): Promise<PublishedBlueprint> =>
            client.createPublishedBlueprint(
              parsed.scope,
              parsed.blueprintName,
              parsed.versionId,
              parsed.body as PublishedBlueprint
            )
        ),
    },
    {
      name: "published_artifacts_list",
      description: "List artifacts for a version of a published blueprint definition.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts",
      operationId: "PublishedArtifacts_List",
      inputSchema: publishedKeySchema,
      handler: (input) =>
        run(
          publishedKeySchema,
          input,
          async (parsed): Promise<ArtifactList> =>
            client.listPublishedArtifacts(parsed.scope, parsed.blueprintName, parsed.versionId)
        ),
    },
    {
      name: "published_artifacts_get",
      description: "Get an artifact for a published blueprint definition.",
      method: "GET",
      path: "/{scope}/providers/Microsoft.Blueprint/blueprints/{blueprintName}/versions/{versionId}/artifacts/{artifactName}",
      operationId: "PublishedArtifacts_Get",
      inputSchema: publishedArtifactKeySchema,
      handler: (input) =>
        run(
          publishedArtifactKeySchema,
          input,
          async (parsed): Promise<Artifact> =>
            client.getPublishedArtifact(parsed.scope, parsed.blueprintName, parsed.versionId, parsed.artifactName)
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
