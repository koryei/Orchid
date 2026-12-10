import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type Artifact,
  type ArtifactKind,
  type ArtifactList,
  type Blueprint,
  type BlueprintList,
  type BlueprintTargetScope,
  type ClientOptions,
  type PublishedBlueprint,
  type PublishedBlueprintList,
  type ResourceProviderOperationList,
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

/** Semantic MCP server exposing every operation of the Azure Blueprint RP. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-blueprint-blueprintdefinition-2017-11-11-preview-swagger";
const SERVER_VERSION = "0.0.1";

const OPERATIONS_PATH = "/providers/Microsoft.Blueprint/operations";
const BLUEPRINTS_PATH =
  "/providers/Microsoft.Management/managementGroups/{managementGroupName}/providers/Microsoft.Blueprint/blueprints";
const BLUEPRINT_PATH = `${BLUEPRINTS_PATH}/{blueprintName}`;
const ARTIFACTS_PATH = `${BLUEPRINT_PATH}/artifacts`;
const ARTIFACT_PATH = `${ARTIFACTS_PATH}/{artifactName}`;
const VERSIONS_PATH = `${BLUEPRINT_PATH}/versions`;
const VERSION_PATH = `${VERSIONS_PATH}/{versionId}`;
const PUBLISHED_ARTIFACTS_PATH = `${VERSION_PATH}/artifacts`;
const PUBLISHED_ARTIFACT_PATH = `${PUBLISHED_ARTIFACTS_PATH}/{artifactName}`;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version query parameter, e.g. 2017-11-11-preview");

const managementGroupNameSchema = z
  .string()
  .min(1)
  .describe("Management Group where the Blueprint is stored");

const blueprintNameSchema = z.string().min(1).describe("Name of the Blueprint definition");

const artifactNameSchema = z.string().min(1).describe("Name of the Blueprint artifact");

const versionIdSchema = z.string().min(1).describe("Version of the published Blueprint");

const targetScopeSchema: z.ZodType<BlueprintTargetScope> = z
  .enum(["subscription", "managementGroup"])
  .describe("The scope where this Blueprint can be applied");

const parameterTypeSchema = z
  .enum(["string", "array", "bool", "int", "object", "secureObject", "secureString"])
  .describe("Allowed data types for Azure Resource Manager template parameters");

const parameterDefinitionMetadataSchema = z
  .object({
    description: z.string().max(500).optional(),
    displayName: z.string().max(256).optional(),
    strongType: z.string().max(64).optional(),
  })
  .strict();

const parameterDefinitionSchema = z
  .object({
    allowedValues: z.array(z.unknown()).optional(),
    defaultValue: z.unknown().optional(),
    metadata: parameterDefinitionMetadataSchema.optional(),
    type: parameterTypeSchema,
  })
  .strict();

const resourceGroupDefinitionSchema = z
  .object({
    dependsOn: z.array(z.string()).optional(),
    location: z.string().max(90).optional(),
    metadata: parameterDefinitionMetadataSchema.optional(),
    name: z.string().min(1).max(90).optional(),
  })
  .strict();

const parameterValueBaseSchema = z
  .object({
    description: z.string().optional(),
    value: z.unknown().optional(),
  })
  .strict();

const blueprintStatusSchema = z
  .object({
    lastModified: z.string().optional(),
    timeCreated: z.string().optional(),
  })
  .strict();

const sharedBlueprintPropertiesSchema = z
  .object({
    description: z.string().max(500).optional(),
    displayName: z.string().max(256).optional(),
    parameters: z.record(parameterDefinitionSchema).optional(),
    resourceGroups: z.record(resourceGroupDefinitionSchema).optional(),
    status: blueprintStatusSchema.optional(),
    targetScope: targetScopeSchema.optional(),
  })
  .strict();

const blueprintPropertiesSchema = sharedBlueprintPropertiesSchema
  .extend({
    layout: z.record(z.unknown()).optional(),
    versions: z.record(z.unknown()).optional(),
  })
  .strict();

const blueprintSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    properties: blueprintPropertiesSchema,
  })
  .strict();

const artifactKindSchema: z.ZodType<ArtifactKind> = z
  .enum(["template", "roleAssignment", "policyAssignment"])
  .describe("Specifies the kind of Blueprint artifact");

const artifactSchema = z
  .object({
    id: z.string().optional(),
    name: z.string().optional(),
    type: z.string().optional(),
    kind: artifactKindSchema,
    properties: z.record(z.unknown()).optional(),
  })
  .strict();

const operationsListSchema = z
  .object({
    apiVersion: apiVersionSchema,
  })
  .strict();

const managementGroupScopeSchema = z
  .object({
    managementGroupName: managementGroupNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const blueprintScopeSchema = z
  .object({
    managementGroupName: managementGroupNameSchema,
    blueprintName: blueprintNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const blueprintPutSchema = z
  .object({
    managementGroupName: managementGroupNameSchema,
    blueprintName: blueprintNameSchema,
    apiVersion: apiVersionSchema,
    body: blueprintSchema,
  })
  .strict();

const artifactScopeSchema = z
  .object({
    managementGroupName: managementGroupNameSchema,
    blueprintName: blueprintNameSchema,
    artifactName: artifactNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const artifactPutSchema = z
  .object({
    managementGroupName: managementGroupNameSchema,
    blueprintName: blueprintNameSchema,
    artifactName: artifactNameSchema,
    apiVersion: apiVersionSchema,
    body: artifactSchema,
  })
  .strict();

const publishedBlueprintScopeSchema = z
  .object({
    managementGroupName: managementGroupNameSchema,
    blueprintName: blueprintNameSchema,
    versionId: versionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const publishedArtifactScopeSchema = z
  .object({
    managementGroupName: managementGroupNameSchema,
    blueprintName: blueprintNameSchema,
    versionId: versionIdSchema,
    artifactName: artifactNameSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
  }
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
      name: "operations_list",
      description: `Lists all available Blueprint resource provider operations from GET ${OPERATIONS_PATH}.`,
      method: "GET",
      path: OPERATIONS_PATH,
      operationId: "Operations_List",
      inputSchema: operationsListSchema,
      handler: (input) =>
        run(operationsListSchema, input, async (parsed): Promise<ResourceProviderOperationList> =>
          client.operationsList({ apiVersion: parsed.apiVersion })
        ),
    },
    {
      name: "blueprints_list",
      description: `Lists Blueprint definitions within a Management Group from GET ${BLUEPRINTS_PATH}.`,
      method: "GET",
      path: BLUEPRINTS_PATH,
      operationId: "Blueprints_List",
      inputSchema: managementGroupScopeSchema,
      handler: (input) =>
        run(managementGroupScopeSchema, input, async (parsed): Promise<BlueprintList> =>
          client.blueprintsList({
            managementGroupName: parsed.managementGroupName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "blueprints_delete",
      description: `Deletes a Blueprint definition via DELETE ${BLUEPRINT_PATH}.`,
      method: "DELETE",
      path: BLUEPRINT_PATH,
      operationId: "Blueprints_Delete",
      inputSchema: blueprintScopeSchema,
      handler: (input) =>
        run(blueprintScopeSchema, input, async (parsed): Promise<Blueprint | undefined> =>
          client.blueprintsDelete({
            managementGroupName: parsed.managementGroupName,
            blueprintName: parsed.blueprintName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "blueprints_get",
      description: `Gets a Blueprint definition via GET ${BLUEPRINT_PATH}.`,
      method: "GET",
      path: BLUEPRINT_PATH,
      operationId: "Blueprints_Get",
      inputSchema: blueprintScopeSchema,
      handler: (input) =>
        run(blueprintScopeSchema, input, async (parsed): Promise<Blueprint> =>
          client.blueprintsGet({
            managementGroupName: parsed.managementGroupName,
            blueprintName: parsed.blueprintName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "blueprints_create_or_update",
      description: `Creates or updates a Blueprint definition via PUT ${BLUEPRINT_PATH}.`,
      method: "PUT",
      path: BLUEPRINT_PATH,
      operationId: "Blueprints_CreateOrUpdate",
      inputSchema: blueprintPutSchema,
      handler: (input) =>
        run(blueprintPutSchema, input, async (parsed): Promise<Blueprint> =>
          client.blueprintsCreateOrUpdate(
            {
              managementGroupName: parsed.managementGroupName,
              blueprintName: parsed.blueprintName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Blueprint
          )
        ),
    },
    {
      name: "artifacts_list",
      description: `Lists artifacts for a given Blueprint via GET ${ARTIFACTS_PATH}.`,
      method: "GET",
      path: ARTIFACTS_PATH,
      operationId: "Artifacts_List",
      inputSchema: blueprintScopeSchema,
      handler: (input) =>
        run(blueprintScopeSchema, input, async (parsed): Promise<ArtifactList> =>
          client.artifactsList({
            managementGroupName: parsed.managementGroupName,
            blueprintName: parsed.blueprintName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "artifacts_delete",
      description: `Deletes a Blueprint artifact via DELETE ${ARTIFACT_PATH}.`,
      method: "DELETE",
      path: ARTIFACT_PATH,
      operationId: "Artifacts_Delete",
      inputSchema: artifactScopeSchema,
      handler: (input) =>
        run(artifactScopeSchema, input, async (parsed): Promise<Artifact | undefined> =>
          client.artifactsDelete({
            managementGroupName: parsed.managementGroupName,
            blueprintName: parsed.blueprintName,
            artifactName: parsed.artifactName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "artifacts_get",
      description: `Gets a Blueprint artifact via GET ${ARTIFACT_PATH}.`,
      method: "GET",
      path: ARTIFACT_PATH,
      operationId: "Artifacts_Get",
      inputSchema: artifactScopeSchema,
      handler: (input) =>
        run(artifactScopeSchema, input, async (parsed): Promise<Artifact> =>
          client.artifactsGet({
            managementGroupName: parsed.managementGroupName,
            blueprintName: parsed.blueprintName,
            artifactName: parsed.artifactName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "artifacts_create_or_update",
      description: `Creates or updates a Blueprint artifact via PUT ${ARTIFACT_PATH}.`,
      method: "PUT",
      path: ARTIFACT_PATH,
      operationId: "Artifacts_CreateOrUpdate",
      inputSchema: artifactPutSchema,
      handler: (input) =>
        run(artifactPutSchema, input, async (parsed): Promise<Artifact> =>
          client.artifactsCreateOrUpdate(
            {
              managementGroupName: parsed.managementGroupName,
              blueprintName: parsed.blueprintName,
              artifactName: parsed.artifactName,
              apiVersion: parsed.apiVersion,
            },
            parsed.body as Artifact
          )
        ),
    },
    {
      name: "published_blueprints_list",
      description: `Lists published versions of a Blueprint via GET ${VERSIONS_PATH}.`,
      method: "GET",
      path: VERSIONS_PATH,
      operationId: "PublishedBlueprints_List",
      inputSchema: blueprintScopeSchema,
      handler: (input) =>
        run(blueprintScopeSchema, input, async (parsed): Promise<PublishedBlueprintList> =>
          client.publishedBlueprintsList({
            managementGroupName: parsed.managementGroupName,
            blueprintName: parsed.blueprintName,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "published_blueprints_delete",
      description: `Deletes a published Blueprint via DELETE ${VERSION_PATH}.`,
      method: "DELETE",
      path: VERSION_PATH,
      operationId: "PublishedBlueprints_Delete",
      inputSchema: publishedBlueprintScopeSchema,
      handler: (input) =>
        run(
          publishedBlueprintScopeSchema,
          input,
          async (parsed): Promise<PublishedBlueprint | undefined> =>
            client.publishedBlueprintsDelete({
              managementGroupName: parsed.managementGroupName,
              blueprintName: parsed.blueprintName,
              versionId: parsed.versionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "published_blueprints_get",
      description: `Gets a published Blueprint via GET ${VERSION_PATH}.`,
      method: "GET",
      path: VERSION_PATH,
      operationId: "PublishedBlueprints_Get",
      inputSchema: publishedBlueprintScopeSchema,
      handler: (input) =>
        run(
          publishedBlueprintScopeSchema,
          input,
          async (parsed): Promise<PublishedBlueprint> =>
            client.publishedBlueprintsGet({
              managementGroupName: parsed.managementGroupName,
              blueprintName: parsed.blueprintName,
              versionId: parsed.versionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "published_blueprints_create",
      description: `Publishes a new immutable Blueprint version with the latest artifacts via PUT ${VERSION_PATH}.`,
      method: "PUT",
      path: VERSION_PATH,
      operationId: "PublishedBlueprints_Create",
      inputSchema: publishedBlueprintScopeSchema,
      handler: (input) =>
        run(
          publishedBlueprintScopeSchema,
          input,
          async (parsed): Promise<PublishedBlueprint> =>
            client.publishedBlueprintsCreate({
              managementGroupName: parsed.managementGroupName,
              blueprintName: parsed.blueprintName,
              versionId: parsed.versionId,
              apiVersion: parsed.apiVersion,
            })
        ),
    },
    {
      name: "published_artifacts_list",
      description: `Lists artifacts for a published Blueprint via GET ${PUBLISHED_ARTIFACTS_PATH}.`,
      method: "GET",
      path: PUBLISHED_ARTIFACTS_PATH,
      operationId: "PublishedArtifacts_List",
      inputSchema: publishedBlueprintScopeSchema,
      handler: (input) =>
        run(publishedBlueprintScopeSchema, input, async (parsed): Promise<ArtifactList> =>
          client.publishedArtifactsList({
            managementGroupName: parsed.managementGroupName,
            blueprintName: parsed.blueprintName,
            versionId: parsed.versionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "published_artifacts_get",
      description: `Gets an artifact for a published Blueprint via GET ${PUBLISHED_ARTIFACT_PATH}.`,
      method: "GET",
      path: PUBLISHED_ARTIFACT_PATH,
      operationId: "PublishedArtifacts_Get",
      inputSchema: publishedArtifactScopeSchema,
      handler: (input) =>
        run(publishedArtifactScopeSchema, input, async (parsed): Promise<Artifact> =>
          client.publishedArtifactsGet({
            managementGroupName: parsed.managementGroupName,
            blueprintName: parsed.blueprintName,
            versionId: parsed.versionId,
            artifactName: parsed.artifactName,
            apiVersion: parsed.apiVersion,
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

export type { ClientOptions };
