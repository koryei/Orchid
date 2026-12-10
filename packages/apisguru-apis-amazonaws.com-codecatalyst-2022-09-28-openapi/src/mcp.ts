/**
 * Semantic MCP server for the Amazon CodeCatalyst API (2022-09-28).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 * Schemas are bounded (length, range, primitive-key enums) so hostile input can
 * never trigger catastrophic backtracking, unbounded payloads or deep nesting.
 */
import { z } from "zod";
import {
  CodeCatalystClient,
  assertSafePayload,
  type JsonObject,
  type CreateAccessTokenRequest,
  type ListAccessTokensRequest,
  type CreateProjectRequest,
  type ListProjectsRequest,
  type UpdateProjectRequest,
  type UpdateSpaceRequest,
  type ListSpacesRequest,
  type CreateDevEnvironmentRequest,
  type ListDevEnvironmentsRequest,
  type UpdateDevEnvironmentRequest,
  type ListDevEnvironmentSessionsRequest,
  type StartDevEnvironmentRequest,
  type StartDevEnvironmentSessionRequest,
  type CreateSourceRepositoryRequest,
  type CreateSourceRepositoryBranchRequest,
  type ListSourceRepositoriesRequest,
  type ListSourceRepositoryBranchesRequest,
  type ListEventLogsRequest,
} from "./client";

const nameSchema = z
  .string()
  .min(3)
  .max(63)
  .regex(/^[a-zA-Z0-9]+(?:[-_.][a-zA-Z0-9]+)*$/)
  .describe("Space, project or repository name (3-63 characters, alphanumerics with - _ .).");

const spaceNameSchema = nameSchema.describe("The name of the space.");
const projectNameSchema = nameSchema.describe("The name of the project in the space.");
const uuidSchema = z
  .string()
  .regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/)
  .describe("System-generated UUID.");
const repositoryNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9][\w\-.]*$/)
  .refine((value) => !value.endsWith(".git"), "must not end with .git")
  .describe("Source repository name; must not end with .git.");
const branchNameSchema = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[a-zA-Z0-9][\w\-./]*$/)
  .refine((value) => !value.includes(".."), "must not contain ..")
  .describe("The name of the branch.");
const sessionIdSchema = z.string().min(1).max(96).describe("The Dev Environment session ID.");
const nextTokenSchema = z
  .string()
  .min(1)
  .max(2048)
  .optional()
  .describe("Pagination token from a previous truncated response.");
const timestampSchema = z.string().datetime().describe("RFC 3339 UTC timestamp.");
const maxResultsSchema = (max: number): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(1).max(max).optional().describe("Maximum number of results to return.");

const instanceTypeSchema = z
  .enum(["dev.standard1.small", "dev.standard1.medium", "dev.standard1.large", "dev.standard1.xlarge"])
  .describe("The Amazon EC2 instance type for the Dev Environment.");

const ideConfigurationSchema = z
  .object({
    runtime: z.string().min(1).max(400).optional().describe("A link to the IDE runtime image."),
    name: z
      .string()
      .min(1)
      .max(128)
      .optional()
      .describe("The IDE name, e.g. Cloud9, IntelliJ, PyCharm, GoLand or VSCode."),
  })
  .describe("Information about an IDE configured for a Dev Environment.");

const repositoryInputSchema = z
  .object({
    repositoryName: repositoryNameSchema,
    branchName: branchNameSchema.optional(),
  })
  .describe("A source repository to clone into the Dev Environment.");

const filterSchema = z
  .object({
    key: z
      .enum(["name", "hasAccessTo", "status", "instanceType", "creatorId"])
      .describe("A key that can be used to sort results."),
    values: z.array(z.string().max(256)).max(10).describe("The values of the key."),
    comparisonOperator: z
      .enum(["EQ", "GT", "GE", "LT", "LE"])
      .optional()
      .describe("The operator used to compare the fields."),
  })
  .describe("A filter used to limit the results of a query.");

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

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: CodeCatalystClient) => Promise<unknown>;
}

let sharedClient: CodeCatalystClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): CodeCatalystClient {
  if (sharedClient === null) {
    sharedClient = new CodeCatalystClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  const parsedSchema = spec.inputSchema;
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: parsedSchema,
    handler: (input: unknown, client?: CodeCatalystClient): Promise<unknown> => {
      assertSafePayload(input, `input for ${spec.name}`);
      const parsed = parsedSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

const accessTokenFields = {
  name: z.string().min(1).max(100).describe("The friendly name of the personal access token."),
  expiresTime: timestampSchema.optional().describe("When the token expires."),
};

const paginationFields = {
  nextToken: nextTokenSchema,
};

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "CreateAccessToken",
    description: "Creates a personal access token (PAT) for the current user.",
    method: "PUT",
    path: "/v1/accessTokens",
    inputSchema: z.object(accessTokenFields),
    handler: (input, client) => client.createAccessToken(input as CreateAccessTokenRequest),
  }),
  defineTool({
    name: "ListAccessTokens",
    description: "Lists all personal access tokens associated with the calling user.",
    method: "POST",
    path: "/v1/accessTokens",
    inputSchema: z.object({
      maxResults: z.number().int().max(10).optional().describe("Maximum results per call."),
      ...paginationFields,
    }),
    handler: (input, client) => client.listAccessTokens(input as ListAccessTokensRequest),
  }),
  defineTool({
    name: "DeleteAccessToken",
    description: "Deletes a specified personal access token (PAT).",
    method: "DELETE",
    path: "/v1/accessTokens/{id}",
    inputSchema: z.object({
      id: z.string().min(1).max(36).describe("The ID of the personal access token to delete."),
    }),
    handler: (input, client) => client.deleteAccessToken(input.id),
  }),
  defineTool({
    name: "CreateProject",
    description: "Creates a project in a specified space.",
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      displayName: z
        .string()
        .min(3)
        .max(63)
        .regex(/^[a-zA-Z0-9]+(?:[-_. ][a-zA-Z0-9]+)*$/)
        .describe("The friendly name of the project."),
      description: z.string().min(0).max(200).optional().describe("The project description."),
    }),
    handler: (input, client) => {
      const body: CreateProjectRequest = { displayName: input.displayName };
      if (input.description !== undefined) body.description = input.description;
      return client.createProject(input.spaceName, body);
    },
  }),
  defineTool({
    name: "ListProjects",
    description: "Retrieves a list of projects in a space.",
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      maxResults: maxResultsSchema(100),
      ...paginationFields,
      filters: z
        .array(
          z.object({
            key: z.enum(["hasAccessTo"]).describe("A key that can be used to sort results."),
            values: z.array(z.string().max(256)).max(10).describe("The values of the key."),
            comparisonOperator: z
              .enum(["EQ", "GT", "GE", "LT", "LE"])
              .optional()
              .describe("The comparison operator."),
          })
        )
        .max(10)
        .optional()
        .describe("Filters narrowing the results."),
    }),
    handler: (input, client) => {
      const { spaceName, ...body } = input;
      return client.listProjects(spaceName, body as ListProjectsRequest);
    },
  }),
  defineTool({
    name: "DeleteProject",
    description: "Deletes a project in a space.",
    method: "DELETE",
    path: "/v1/spaces/{spaceName}/projects/{name}",
    inputSchema: z.object({ spaceName: spaceNameSchema, name: projectNameSchema }),
    handler: (input, client) => client.deleteProject(input.spaceName, input.name),
  }),
  defineTool({
    name: "GetProject",
    description: "Returns information about a project.",
    method: "GET",
    path: "/v1/spaces/{spaceName}/projects/{name}",
    inputSchema: z.object({ spaceName: spaceNameSchema, name: projectNameSchema }),
    handler: (input, client) => client.getProject(input.spaceName, input.name),
  }),
  defineTool({
    name: "UpdateProject",
    description: "Changes one or more values for a project.",
    method: "PATCH",
    path: "/v1/spaces/{spaceName}/projects/{name}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      name: projectNameSchema,
      description: z.string().min(0).max(200).optional().describe("The description of the project."),
    }),
    handler: (input, client) => {
      const body: UpdateProjectRequest = {};
      if (input.description !== undefined) body.description = input.description;
      return client.updateProject(input.spaceName, input.name, body);
    },
  }),
  defineTool({
    name: "DeleteSpace",
    description: "Deletes a space. This cannot be undone.",
    method: "DELETE",
    path: "/v1/spaces/{name}",
    inputSchema: z.object({ name: spaceNameSchema }),
    handler: (input, client) => client.deleteSpace(input.name),
  }),
  defineTool({
    name: "GetSpace",
    description: "Returns information about a space.",
    method: "GET",
    path: "/v1/spaces/{name}",
    inputSchema: z.object({ name: spaceNameSchema }),
    handler: (input, client) => client.getSpace(input.name),
  }),
  defineTool({
    name: "UpdateSpace",
    description: "Changes one or more values for a space.",
    method: "PATCH",
    path: "/v1/spaces/{name}",
    inputSchema: z.object({
      name: spaceNameSchema,
      description: z.string().min(0).max(200).optional().describe("The description of the space."),
    }),
    handler: (input, client) => {
      const body: UpdateSpaceRequest = {};
      if (input.description !== undefined) body.description = input.description;
      return client.updateSpace(input.name, body);
    },
  }),
  defineTool({
    name: "ListSpaces",
    description: "Retrieves a list of spaces.",
    method: "POST",
    path: "/v1/spaces",
    inputSchema: z.object({ ...paginationFields }),
    handler: (input, client) => client.listSpaces(input as ListSpacesRequest),
  }),
  defineTool({
    name: "GetSubscription",
    description:
      "Returns information about the Amazon Web Services account used for billing and the billing plan for the space.",
    method: "GET",
    path: "/v1/spaces/{spaceName}/subscription",
    inputSchema: z.object({ spaceName: spaceNameSchema }),
    handler: (input, client) => client.getSubscription(input.spaceName),
  }),
  defineTool({
    name: "GetUserDetails",
    description: "Returns information about a user.",
    method: "GET",
    path: "/userDetails",
    inputSchema: z.object({
      id: z.string().min(1).max(256).optional().describe("The system-generated unique ID of the user."),
      userName: z
        .string()
        .min(3)
        .max(100)
        .regex(/^[a-zA-Z0-9]{3,100}$/)
        .optional()
        .describe("The name of the user as displayed in Amazon CodeCatalyst."),
    }),
    handler: (input, client) => client.getUserDetails(input),
  }),
  defineTool({
    name: "VerifySession",
    description: "Verifies whether the calling user has a valid login and session.",
    method: "GET",
    path: "/session",
    inputSchema: z.object({}),
    handler: (_input, client) => client.verifySession(),
  }),
  defineTool({
    name: "CreateDevEnvironment",
    description: "Creates a Dev Environment in a project.",
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      repositories: z.array(repositoryInputSchema).max(10).optional(),
      clientToken: z.string().min(1).max(1024).optional().describe("Idempotency token."),
      alias: nameSchema.optional().describe("The user-defined alias for a Dev Environment."),
      ides: z.array(ideConfigurationSchema).max(1).optional(),
      instanceType: instanceTypeSchema,
      inactivityTimeoutMinutes: z.number().int().min(0).max(1200).optional(),
      persistentStorage: z
        .object({
          sizeInGiB: z.number().int().min(0).max(64).optional().describe("Persistent storage GiB."),
        })
        .describe("Persistent storage configuration."),
    }),
    handler: (input, client) => {
      const { spaceName, projectName, ...body } = input;
      return client.createDevEnvironment(
        spaceName,
        projectName,
        body as CreateDevEnvironmentRequest
      );
    },
  }),
  defineTool({
    name: "ListDevEnvironments",
    description: "Retrieves a list of Dev Environments in a project.",
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      filters: z.array(filterSchema).max(10).optional(),
      ...paginationFields,
      maxResults: maxResultsSchema(50),
    }),
    handler: (input, client) => {
      const { spaceName, projectName, ...body } = input;
      return client.listDevEnvironments(
        spaceName,
        projectName,
        body as ListDevEnvironmentsRequest
      );
    },
  }),
  defineTool({
    name: "DeleteDevEnvironment",
    description: "Deletes a Dev Environment.",
    method: "DELETE",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      id: uuidSchema.describe("The unique ID of the Dev Environment to delete."),
    }),
    handler: (input, client) =>
      client.deleteDevEnvironment(input.spaceName, input.projectName, input.id),
  }),
  defineTool({
    name: "GetDevEnvironment",
    description: "Returns information about a Dev Environment.",
    method: "GET",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      id: uuidSchema.describe("The unique ID of the Dev Environment."),
    }),
    handler: (input, client) =>
      client.getDevEnvironment(input.spaceName, input.projectName, input.id),
  }),
  defineTool({
    name: "UpdateDevEnvironment",
    description: "Changes one or more values for a Dev Environment.",
    method: "PATCH",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      id: uuidSchema,
      alias: z.string().min(0).max(128).optional().describe("The user-specified alias."),
      ides: z.array(ideConfigurationSchema).max(1).optional(),
      instanceType: instanceTypeSchema.optional(),
      inactivityTimeoutMinutes: z.number().int().min(0).max(1200).optional(),
      clientToken: z.string().min(1).max(1024).optional().describe("Idempotency token."),
    }),
    handler: (input, client) => {
      const { spaceName, projectName, id, ...body } = input;
      return client.updateDevEnvironment(
        spaceName,
        projectName,
        id,
        body as UpdateDevEnvironmentRequest
      );
    },
  }),
  defineTool({
    name: "ListDevEnvironmentSessions",
    description: "Retrieves a list of active sessions for a Dev Environment.",
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{devEnvironmentId}/sessions",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      devEnvironmentId: uuidSchema,
      ...paginationFields,
      maxResults: maxResultsSchema(200),
    }),
    handler: (input, client) => {
      const { spaceName, projectName, devEnvironmentId, ...body } = input;
      return client.listDevEnvironmentSessions(
        spaceName,
        projectName,
        devEnvironmentId,
        body as ListDevEnvironmentSessionsRequest
      );
    },
  }),
  defineTool({
    name: "StartDevEnvironment",
    description: "Starts a specified Dev Environment and puts it into an active state.",
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/start",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      id: uuidSchema,
      ides: z.array(ideConfigurationSchema).max(1).optional(),
      instanceType: instanceTypeSchema.optional(),
      inactivityTimeoutMinutes: z.number().int().min(0).max(1200).optional(),
    }),
    handler: (input, client) => {
      const { spaceName, projectName, id, ...body } = input;
      return client.startDevEnvironment(
        spaceName,
        projectName,
        id,
        body as StartDevEnvironmentRequest
      );
    },
  }),
  defineTool({
    name: "StartDevEnvironmentSession",
    description: "Starts a session for a specified Dev Environment.",
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/session",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      id: uuidSchema,
      sessionConfiguration: z
        .object({
          sessionType: z.enum(["SSM", "SSH"]).describe("The type of the session."),
          executeCommandSessionConfiguration: z
            .object({
              command: z.string().min(1).max(255).describe("The command to run."),
              arguments: z.array(z.string().min(1).max(255)).max(64).optional(),
            })
            .optional(),
        })
        .describe("Information about the configuration of a Dev Environment session."),
    }),
    handler: (input, client) => {
      const { spaceName, projectName, id, sessionConfiguration } = input;
      const body: StartDevEnvironmentSessionRequest = { sessionConfiguration };
      return client.startDevEnvironmentSession(spaceName, projectName, id, body);
    },
  }),
  defineTool({
    name: "StopDevEnvironment",
    description: "Pauses a specified Dev Environment and places it in a non-running state.",
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/stop",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      id: uuidSchema,
    }),
    handler: (input, client) =>
      client.stopDevEnvironment(input.spaceName, input.projectName, input.id),
  }),
  defineTool({
    name: "StopDevEnvironmentSession",
    description: "Stops a session for a specified Dev Environment.",
    method: "DELETE",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/devEnvironments/{id}/session/{sessionId}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      id: uuidSchema,
      sessionId: sessionIdSchema,
    }),
    handler: (input, client) =>
      client.stopDevEnvironmentSession(
        input.spaceName,
        input.projectName,
        input.id,
        input.sessionId
      ),
  }),
  defineTool({
    name: "CreateSourceRepository",
    description: "Creates an empty Git-based source repository in a project.",
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      name: repositoryNameSchema,
      description: z
        .string()
        .min(1)
        .max(255)
        .optional()
        .describe("The description of the source repository."),
    }),
    handler: (input, client) => {
      const body: CreateSourceRepositoryRequest = {};
      if (input.description !== undefined) body.description = input.description;
      return client.createSourceRepository(input.spaceName, input.projectName, input.name, body);
    },
  }),
  defineTool({
    name: "DeleteSourceRepository",
    description: "Deletes a source repository.",
    method: "DELETE",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      name: repositoryNameSchema,
    }),
    handler: (input, client) =>
      client.deleteSourceRepository(input.spaceName, input.projectName, input.name),
  }),
  defineTool({
    name: "GetSourceRepository",
    description: "Returns information about a source repository.",
    method: "GET",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{name}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      name: repositoryNameSchema,
    }),
    handler: (input, client) =>
      client.getSourceRepository(input.spaceName, input.projectName, input.name),
  }),
  defineTool({
    name: "GetSourceRepositoryCloneUrls",
    description: "Returns the URLs that can be used with a Git client to clone a source repository.",
    method: "GET",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/cloneUrls",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      sourceRepositoryName: repositoryNameSchema,
    }),
    handler: (input, client) =>
      client.getSourceRepositoryCloneUrls(
        input.spaceName,
        input.projectName,
        input.sourceRepositoryName
      ),
  }),
  defineTool({
    name: "CreateSourceRepositoryBranch",
    description: "Creates a branch in a specified source repository.",
    method: "PUT",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches/{name}",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      sourceRepositoryName: repositoryNameSchema,
      name: branchNameSchema,
      headCommitId: z
        .string()
        .min(1)
        .max(64)
        .regex(/^[0-9a-zA-Z]+$/)
        .optional()
        .describe("The commit ID from which to create the new branch."),
    }),
    handler: (input, client) => {
      const body: CreateSourceRepositoryBranchRequest = {};
      if (input.headCommitId !== undefined) body.headCommitId = input.headCommitId;
      return client.createSourceRepositoryBranch(
        input.spaceName,
        input.projectName,
        input.sourceRepositoryName,
        input.name,
        body
      );
    },
  }),
  defineTool({
    name: "ListSourceRepositories",
    description: "Retrieves a list of source repositories in a project.",
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      ...paginationFields,
      maxResults: maxResultsSchema(200),
    }),
    handler: (input, client) => {
      const { spaceName, projectName, ...body } = input;
      return client.listSourceRepositories(
        spaceName,
        projectName,
        body as ListSourceRepositoriesRequest
      );
    },
  }),
  defineTool({
    name: "ListSourceRepositoryBranches",
    description: "Retrieves a list of branches in a specified source repository.",
    method: "POST",
    path: "/v1/spaces/{spaceName}/projects/{projectName}/sourceRepositories/{sourceRepositoryName}/branches",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      projectName: projectNameSchema,
      sourceRepositoryName: repositoryNameSchema,
      ...paginationFields,
      maxResults: maxResultsSchema(50),
    }),
    handler: (input, client) => {
      const { spaceName, projectName, sourceRepositoryName, ...body } = input;
      return client.listSourceRepositoryBranches(
        spaceName,
        projectName,
        sourceRepositoryName,
        body as ListSourceRepositoryBranchesRequest
      );
    },
  }),
  defineTool({
    name: "ListEventLogs",
    description: "Retrieves a list of events that occurred during a specified time period in a space.",
    method: "POST",
    path: "/v1/spaces/{spaceName}/eventLogs",
    inputSchema: z.object({
      spaceName: spaceNameSchema,
      startTime: timestampSchema.describe("Start of the time range to retrieve events from."),
      endTime: timestampSchema.describe("End of the time range to retrieve events from."),
      eventName: z
        .string()
        .max(256)
        .regex(/^[a-zA-Z0-9][\w.:-]*$/)
        .optional()
        .describe("The name of the event."),
      ...paginationFields,
      maxResults: maxResultsSchema(250),
    }),
    handler: (input, client) => {
      const { spaceName, ...body } = input;
      return client.listEventLogs(spaceName, body as ListEventLogsRequest);
    },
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
