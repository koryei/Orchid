/**
 * Semantic MCP server for the AWS GameSparks API (2021-08-17).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  GameSparksClient,
  type CreateGameRequest,
  type CreateSnapshotRequest,
  type CreateStageRequest,
  type ImportGameConfigurationRequest,
  type JsonObject,
  type StartGeneratedCodeJobRequest,
  type StartStageDeploymentRequest,
  type TagResourceRequest,
  type UpdateGameConfigurationRequest,
  type UpdateGameRequest,
  type UpdateSnapshotRequest,
  type UpdateStageRequest,
} from "./client";

const gameNameSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the game.");

const stageNameSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the stage.");

const playerIdSchema = z
  .string()
  .min(1)
  .max(44)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The unique identifier representing a player.");

const snapshotIdSchema = z
  .string()
  .min(33)
  .max(36)
  .regex(/^Snapshot_\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3,6}Z$/)
  .describe("The identifier of the snapshot, e.g. Snapshot_2021-08-17T00:00:00.000Z.");

const jobIdSchema = z
  .string()
  .regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/)
  .describe("The identifier of the code generation job (UUID).");

const namespaceSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The namespace (qualifier) of the extension.");

const extensionNameSchema = z
  .string()
  .min(1)
  .max(36)
  .regex(/^[a-zA-Z0-9_-]+$/)
  .describe("The name of the extension.");

const extensionVersionSchema = z
  .string()
  .min(0)
  .max(20)
  .describe("The version of the extension.");

const resourceArnSchema = z
  .string()
  .min(20)
  .max(2048)
  .regex(/^arn:aws:gamesparks:/)
  .describe("The Amazon Resource Name (ARN) of the GameSparks resource.");

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(100)
  .describe("The maximum number of results to return.");

const nextTokenSchema = z
  .string()
  .min(1)
  .max(1024)
  .describe("The token that indicates the start of the next sequential page of results.");

const sectionsSchema = z
  .array(z.string().min(1).max(36))
  .min(1)
  .max(100)
  .describe("The list of configuration section names.");

const deploymentIdSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("The identifier of the stage deployment.");

const tagKeysSchema = z
  .array(z.string().min(1).max(128))
  .min(1)
  .max(50)
  .describe("The keys of the tags to remove.");

const tagMapSchema = z
  .record(z.string().max(256))
  .describe("A map of tag keys to tag values.");

const descriptionSchema = z.string().max(250).describe("An optional human description.");

const clientTokenSchema = z
  .string()
  .min(33)
  .max(126)
  .describe("A client-defined token making the request idempotent.");

const roleSchema = z
  .string()
  .min(20)
  .max(2048)
  .describe("The Amazon Resource Name (ARN) of the IAM role to run the game with.");

const generatorSchema = z
  .object({
    GameSdkVersion: z.string().min(5).max(10).optional().describe("Target Game SDK version."),
    Language: z.string().min(1).max(16).optional().describe("Programming language of the code."),
    TargetPlatform: z.string().min(1).max(16).optional().describe("Platform running the code."),
  })
  .describe("Properties that specify the code generator for a generated code job.");

const sectionModificationSchema = z
  .object({
    Operation: z.enum(["ADD", "REMOVE", "REPLACE"]).describe("Operation to perform."),
    Path: z.string().min(1).max(500).describe("Path within the section content to modify."),
    Section: z.string().min(1).max(36).describe("Section to modify."),
    Value: z.record(z.unknown()).optional().describe("Value used for add and replace."),
  })
  .describe("A single modification to the configuration section.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: GameSparksClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: GameSparksClient) => Promise<unknown>;
}

let sharedClient: GameSparksClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): GameSparksClient {
  if (sharedClient === null) {
    sharedClient = new GameSparksClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: GameSparksClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateGame",
    description: "Creates a new game with an empty configuration.",
    method: "POST",
    path: "/game",
    inputSchema: z.object({
      ClientToken: clientTokenSchema.optional(),
      Description: descriptionSchema.optional(),
      GameName: gameNameSchema,
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => client.createGame(input as CreateGameRequest),
  }),
  defineTool({
    name: "ListGames",
    description: "Gets a paginated list of games.",
    method: "GET",
    path: "/game",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listGames(input),
  }),
  defineTool({
    name: "CreateSnapshot",
    description: "Creates a snapshot of the game configuration.",
    method: "POST",
    path: "/game/{GameName}/snapshot",
    inputSchema: z.object({
      GameName: gameNameSchema,
      Description: descriptionSchema.optional(),
    }),
    handler: (input, client) =>
      client.createSnapshot(
        { GameName: input.GameName },
        { Description: input.Description } as CreateSnapshotRequest
      ),
  }),
  defineTool({
    name: "ListSnapshots",
    description: "Gets a paginated list of snapshot summaries from the game.",
    method: "GET",
    path: "/game/{GameName}/snapshot",
    inputSchema: z.object({
      GameName: gameNameSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listSnapshots(
        { GameName: input.GameName },
        { MaxResults: input.MaxResults, NextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "CreateStage",
    description: "Creates a new stage for stage-by-stage game development and deployment.",
    method: "POST",
    path: "/game/{GameName}/stage",
    inputSchema: z.object({
      GameName: gameNameSchema,
      ClientToken: clientTokenSchema.optional(),
      Description: descriptionSchema.optional(),
      Role: roleSchema,
      StageName: stageNameSchema,
      Tags: tagMapSchema.optional(),
    }),
    handler: (input, client) => {
      const { GameName, ...body } = input;
      return client.createStage({ GameName }, body as CreateStageRequest);
    },
  }),
  defineTool({
    name: "ListStages",
    description: "Gets a paginated list of stage summaries from the game.",
    method: "GET",
    path: "/game/{GameName}/stage",
    inputSchema: z.object({
      GameName: gameNameSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listStages(
        { GameName: input.GameName },
        { MaxResults: input.MaxResults, NextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "DeleteGame",
    description: "Deletes a game.",
    method: "DELETE",
    path: "/game/{GameName}",
    inputSchema: z.object({ GameName: gameNameSchema }),
    handler: (input, client) => client.deleteGame(input),
  }),
  defineTool({
    name: "GetGame",
    description: "Gets details about a game.",
    method: "GET",
    path: "/game/{GameName}",
    inputSchema: z.object({ GameName: gameNameSchema }),
    handler: (input, client) => client.getGame(input),
  }),
  defineTool({
    name: "UpdateGame",
    description: "Updates details of the game.",
    method: "PATCH",
    path: "/game/{GameName}",
    inputSchema: z.object({
      GameName: gameNameSchema,
      Description: descriptionSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateGame({ GameName: input.GameName }, { Description: input.Description } as UpdateGameRequest),
  }),
  defineTool({
    name: "DeleteStage",
    description: "Deletes a stage from a game, along with the associated game runtime.",
    method: "DELETE",
    path: "/game/{GameName}/stage/{StageName}",
    inputSchema: z.object({ GameName: gameNameSchema, StageName: stageNameSchema }),
    handler: (input, client) => client.deleteStage(input),
  }),
  defineTool({
    name: "GetStage",
    description: "Gets information about a stage.",
    method: "GET",
    path: "/game/{GameName}/stage/{StageName}",
    inputSchema: z.object({ GameName: gameNameSchema, StageName: stageNameSchema }),
    handler: (input, client) => client.getStage(input),
  }),
  defineTool({
    name: "UpdateStage",
    description: "Updates the metadata of a stage.",
    method: "PATCH",
    path: "/game/{GameName}/stage/{StageName}",
    inputSchema: z.object({
      GameName: gameNameSchema,
      StageName: stageNameSchema,
      Description: descriptionSchema.optional(),
      Role: roleSchema.optional(),
    }),
    handler: (input, client) => {
      const { GameName, StageName, ...body } = input;
      return client.updateStage({ GameName, StageName }, body as UpdateStageRequest);
    },
  }),
  defineTool({
    name: "DisconnectPlayer",
    description: "Disconnects a player from the game runtime.",
    method: "POST",
    path: "/runtime/game/{GameName}/stage/{StageName}/player/{PlayerId}/disconnect",
    inputSchema: z.object({
      GameName: gameNameSchema,
      StageName: stageNameSchema,
      PlayerId: playerIdSchema,
    }),
    handler: (input, client) => client.disconnectPlayer(input),
  }),
  defineTool({
    name: "ExportSnapshot",
    description: "Exports a game configuration snapshot.",
    method: "GET",
    path: "/game/{GameName}/snapshot/{SnapshotId}/export",
    inputSchema: z.object({ GameName: gameNameSchema, SnapshotId: snapshotIdSchema }),
    handler: (input, client) => client.exportSnapshot(input),
  }),
  defineTool({
    name: "GetExtension",
    description: "Gets details about a specified extension.",
    method: "GET",
    path: "/extension/{Namespace}/{Name}",
    inputSchema: z.object({ Namespace: namespaceSchema, Name: extensionNameSchema }),
    handler: (input, client) => client.getExtension(input),
  }),
  defineTool({
    name: "GetExtensionVersion",
    description: "Gets details about a specified extension version.",
    method: "GET",
    path: "/extension/{Namespace}/{Name}/version/{ExtensionVersion}",
    inputSchema: z.object({
      Namespace: namespaceSchema,
      Name: extensionNameSchema,
      ExtensionVersion: extensionVersionSchema,
    }),
    handler: (input, client) => client.getExtensionVersion(input),
  }),
  defineTool({
    name: "GetGameConfiguration",
    description: "Gets the configuration of the game.",
    method: "GET",
    path: "/game/{GameName}/configuration",
    inputSchema: z.object({
      GameName: gameNameSchema,
      Sections: sectionsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getGameConfiguration({ GameName: input.GameName }, { Sections: input.Sections }),
  }),
  defineTool({
    name: "ImportGameConfiguration",
    description:
      "Imports a game configuration, replacing the current configuration of the game.",
    method: "PUT",
    path: "/game/{GameName}/configuration",
    inputSchema: z.object({
      GameName: gameNameSchema,
      File: z
        .string()
        .min(10)
        .max(1024000)
        .describe("The JSON string containing the configuration sections."),
    }),
    handler: (input, client) =>
      client.importGameConfiguration(
        { GameName: input.GameName },
        { ImportSource: { File: input.File } } as ImportGameConfigurationRequest
      ),
  }),
  defineTool({
    name: "UpdateGameConfiguration",
    description: "Updates one or more sections of the game configuration.",
    method: "PATCH",
    path: "/game/{GameName}/configuration",
    inputSchema: z.object({
      GameName: gameNameSchema,
      Modifications: z.array(sectionModificationSchema).min(1).max(100).describe("The list of modifications to make."),
    }),
    handler: (input, client) =>
      client.updateGameConfiguration(
        { GameName: input.GameName },
        { Modifications: input.Modifications } as UpdateGameConfigurationRequest
      ),
  }),
  defineTool({
    name: "GetGeneratedCodeJob",
    description: "Gets details about a job that is generating code for a snapshot.",
    method: "GET",
    path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-job/{JobId}",
    inputSchema: z.object({
      GameName: gameNameSchema,
      SnapshotId: snapshotIdSchema,
      JobId: jobIdSchema,
    }),
    handler: (input, client) => client.getGeneratedCodeJob(input),
  }),
  defineTool({
    name: "GetPlayerConnectionStatus",
    description: "Gets the status of a player's connection to the game runtime.",
    method: "GET",
    path: "/runtime/game/{GameName}/stage/{StageName}/player/{PlayerId}/connection",
    inputSchema: z.object({
      GameName: gameNameSchema,
      StageName: stageNameSchema,
      PlayerId: playerIdSchema,
    }),
    handler: (input, client) => client.getPlayerConnectionStatus(input),
  }),
  defineTool({
    name: "GetSnapshot",
    description: "Gets a copy of the game configuration in a snapshot.",
    method: "GET",
    path: "/game/{GameName}/snapshot/{SnapshotId}",
    inputSchema: z.object({
      GameName: gameNameSchema,
      SnapshotId: snapshotIdSchema,
      Sections: sectionsSchema.optional(),
    }),
    handler: (input, client) =>
      client.getSnapshot(
        { GameName: input.GameName, SnapshotId: input.SnapshotId },
        { Sections: input.Sections }
      ),
  }),
  defineTool({
    name: "UpdateSnapshot",
    description: "Updates the metadata of a GameSparks snapshot.",
    method: "PATCH",
    path: "/game/{GameName}/snapshot/{SnapshotId}",
    inputSchema: z.object({
      GameName: gameNameSchema,
      SnapshotId: snapshotIdSchema,
      Description: descriptionSchema.optional(),
    }),
    handler: (input, client) =>
      client.updateSnapshot(
        { GameName: input.GameName, SnapshotId: input.SnapshotId },
        { Description: input.Description } as UpdateSnapshotRequest
      ),
  }),
  defineTool({
    name: "GetStageDeployment",
    description: "Gets information about a stage deployment.",
    method: "GET",
    path: "/game/{GameName}/stage/{StageName}/deployment",
    inputSchema: z.object({
      GameName: gameNameSchema,
      StageName: stageNameSchema,
      DeploymentId: deploymentIdSchema.optional(),
    }),
    handler: (input, client) =>
      client.getStageDeployment(
        { GameName: input.GameName, StageName: input.StageName },
        { DeploymentId: input.DeploymentId }
      ),
  }),
  defineTool({
    name: "StartStageDeployment",
    description: "Deploys a snapshot to the stage and creates a new game runtime.",
    method: "POST",
    path: "/game/{GameName}/stage/{StageName}/deployment",
    inputSchema: z.object({
      GameName: gameNameSchema,
      StageName: stageNameSchema,
      ClientToken: clientTokenSchema.optional(),
      SnapshotId: snapshotIdSchema,
    }),
    handler: (input, client) => {
      const { GameName, StageName, ...body } = input;
      return client.startStageDeployment(
        { GameName, StageName },
        body as StartStageDeploymentRequest
      );
    },
  }),
  defineTool({
    name: "ListExtensionVersions",
    description: "Gets a paginated list of available versions for the extension.",
    method: "GET",
    path: "/extension/{Namespace}/{Name}/version",
    inputSchema: z.object({
      Namespace: namespaceSchema,
      Name: extensionNameSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listExtensionVersions(
        { Namespace: input.Namespace, Name: input.Name },
        { MaxResults: input.MaxResults, NextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "ListExtensions",
    description: "Gets a paginated list of available extensions.",
    method: "GET",
    path: "/extension",
    inputSchema: z.object({
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) => client.listExtensions(input),
  }),
  defineTool({
    name: "ListGeneratedCodeJobs",
    description: "Gets a paginated list of code generation jobs for a snapshot.",
    method: "GET",
    path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-jobs",
    inputSchema: z.object({
      GameName: gameNameSchema,
      SnapshotId: snapshotIdSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listGeneratedCodeJobs(
        { GameName: input.GameName, SnapshotId: input.SnapshotId },
        { MaxResults: input.MaxResults, NextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "ListStageDeployments",
    description: "Gets a paginated list of stage deployment summaries from the game.",
    method: "GET",
    path: "/game/{GameName}/stage/{StageName}/deployments",
    inputSchema: z.object({
      GameName: gameNameSchema,
      StageName: stageNameSchema,
      MaxResults: maxResultsSchema.optional(),
      NextToken: nextTokenSchema.optional(),
    }),
    handler: (input, client) =>
      client.listStageDeployments(
        { GameName: input.GameName, StageName: input.StageName },
        { MaxResults: input.MaxResults, NextToken: input.NextToken }
      ),
  }),
  defineTool({
    name: "ListTagsForResource",
    description: "Lists the tags associated with a GameSparks resource.",
    method: "GET",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({ ResourceArn: resourceArnSchema }),
    handler: (input, client) => client.listTagsForResource(input),
  }),
  defineTool({
    name: "TagResource",
    description: "Adds tags to a GameSparks resource.",
    method: "POST",
    path: "/tags/{ResourceArn}",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tags: tagMapSchema,
    }),
    handler: (input, client) =>
      client.tagResource(
        { ResourceArn: input.ResourceArn },
        { tags: input.tags } as TagResourceRequest
      ),
  }),
  defineTool({
    name: "StartGeneratedCodeJob",
    description:
      "Starts an asynchronous process that generates client code for system-defined and custom messages.",
    method: "POST",
    path: "/game/{GameName}/snapshot/{SnapshotId}/generated-sdk-code-job",
    inputSchema: z.object({
      GameName: gameNameSchema,
      SnapshotId: snapshotIdSchema,
      Generator: generatorSchema,
    }),
    handler: (input, client) =>
      client.startGeneratedCodeJob(
        { GameName: input.GameName, SnapshotId: input.SnapshotId },
        { Generator: input.Generator } as StartGeneratedCodeJobRequest
      ),
  }),
  defineTool({
    name: "UntagResource",
    description: "Removes tags from a GameSparks resource.",
    method: "DELETE",
    path: "/tags/{ResourceArn}#tagKeys",
    inputSchema: z.object({
      ResourceArn: resourceArnSchema,
      tagKeys: tagKeysSchema,
    }),
    handler: (input, client) =>
      client.untagResource({ ResourceArn: input.ResourceArn }, { tagKeys: input.tagKeys }),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: GameSparksClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
