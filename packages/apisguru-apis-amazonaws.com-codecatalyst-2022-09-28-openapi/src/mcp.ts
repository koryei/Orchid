/**
 * Semantic MCP server for the Amazon CodeCatalyst API (2022-09-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Tools are generated from the operation table in `./endpoints`: the path
 * parameters of a row become required schema fields, and the operation-specific
 * fields come from `./extras`.
 */
import { z } from "zod";
import { pathParamNames } from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/route";
import { assertSafePayload } from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/guards";
import type { JsonObject } from "@factory/core/kits/apisguru-apis-amazonaws.com-codecatalyst-2022-09-28-openapi/types";
import { CodeCatalystClient } from "./client";
import { OPERATIONS, type OperationRow } from "./endpoints";
import { OPERATION_EXTRAS, OPERATION_PATH_OVERRIDES } from "./extras";
import { PATH_PARAM_SCHEMAS } from "./schema";

export {
  branchNameSchema,
  projectNameSchema,
  repositoryNameSchema,
  spaceNameSchema,
  uuidSchema,
} from "./schema";

/** Context handed to every MCP tool handler. */
export interface McpToolContext {
  readonly client: CodeCatalystClient;
}

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: CodeCatalystClient) => Promise<unknown>;
}

/** Human summary of each operation, used as the MCP tool description. */
const OPERATION_DESCRIPTIONS: Readonly<Record<string, string>> = {
  CreateAccessToken: "Creates a personal access token (PAT) for the current user.",
  ListAccessTokens: "Lists all personal access tokens associated with the calling user.",
  DeleteAccessToken: "Deletes a specified personal access token (PAT).",
  CreateProject: "Creates a project in a specified space.",
  ListProjects: "Retrieves a list of projects in a space.",
  DeleteProject: "Deletes a project in a space.",
  GetProject: "Returns information about a project.",
  UpdateProject: "Changes one or more values for a project.",
  DeleteSpace: "Deletes a space. This cannot be undone.",
  GetSpace: "Returns information about a space.",
  UpdateSpace: "Changes one or more values for a space.",
  ListSpaces: "Retrieves a list of spaces.",
  GetSubscription: "Returns the billing account and plan for a space.",
  GetUserDetails: "Returns information about a user.",
  VerifySession: "Verifies whether the calling user has a valid login and session.",
  CreateDevEnvironment: "Creates a Dev Environment in a project.",
  ListDevEnvironments: "Retrieves a list of Dev Environments in a project.",
  DeleteDevEnvironment: "Deletes a Dev Environment.",
  GetDevEnvironment: "Returns information about a Dev Environment.",
  UpdateDevEnvironment: "Changes one or more values for a Dev Environment.",
  ListDevEnvironmentSessions: "Retrieves a list of active sessions for a Dev Environment.",
  StartDevEnvironment: "Starts a specified Dev Environment and puts it into an active state.",
  StartDevEnvironmentSession: "Starts a session for a specified Dev Environment.",
  StopDevEnvironment: "Pauses a specified Dev Environment and places it in a non-running state.",
  StopDevEnvironmentSession: "Stops a session for a specified Dev Environment.",
  CreateSourceRepository: "Creates an empty Git-based source repository in a project.",
  DeleteSourceRepository: "Deletes a source repository.",
  GetSourceRepository: "Returns information about a source repository.",
  GetSourceRepositoryCloneUrls:
    "Returns the URLs that can be used with a Git client to clone a repository.",
  CreateSourceRepositoryBranch: "Creates a branch in a specified source repository.",
  ListSourceRepositories: "Retrieves a list of source repositories in a project.",
  ListSourceRepositoryBranches: "Retrieves a list of branches in a specified source repository.",
  ListEventLogs: "Retrieves a list of events that occurred during a time period in a space.",
};

/** Input schema of one operation: required path parameters plus its extras. */
function inputSchemaFor(op: OperationRow): z.ZodTypeAny {
  const overrides = OPERATION_PATH_OVERRIDES[op.operationId] ?? {};
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of pathParamNames(op.path)) {
    const schema = overrides[name] ?? PATH_PARAM_SCHEMAS[name];
    if (schema === undefined) {
      throw new Error(`No schema for path parameter: ${name}`);
    }
    shape[name] = schema;
  }
  for (const [name, schema] of Object.entries(OPERATION_EXTRAS[op.operationId] ?? {})) {
    shape[name] = schema;
  }
  return z.object(shape);
}

let sharedClient: CodeCatalystClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeCatalystClient {
  if (sharedClient === null) {
    sharedClient = new CodeCatalystClient();
  }
  return sharedClient;
}

/** Builds one MCP tool from its operation row. */
function defineTool(op: OperationRow): McpTool {
  const inputSchema = inputSchemaFor(op);
  return {
    name: op.operationId,
    description: OPERATION_DESCRIPTIONS[op.operationId] ?? op.operationId,
    method: op.method,
    path: op.path,
    inputSchema,
    handler: (input: unknown, client?: CodeCatalystClient): Promise<unknown> => {
      assertSafePayload(input, `input for ${op.operationId}`);
      const parsed = inputSchema.parse(input) as JsonObject;
      return (client ?? getSharedClient()).dispatch(op.operationId, parsed);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = OPERATIONS.map(defineTool);

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: CodeCatalystClient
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
