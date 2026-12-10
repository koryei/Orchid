import { z } from "zod";
import {
  ApiError,
  CircleCIClient,
  type Build,
  type BuildDetail,
  type BuildSummary,
  type CheckoutKey,
  type ClientOptions,
  type EnvVar,
  type Project,
  type StatusMessage,
  type TestMetadata,
  type User,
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

/** Semantic MCP server exposing every operation of the CircleCI REST API v1. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-circleci.com-v1-openapi";
const SERVER_VERSION = "v1";

/** Identifier accepted for username/project style path segments. */
const identifier = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._-]*$/, `${label} must be a plain identifier`)
    .describe(`${label} (example: ${example})`);

/** Branch name; slashes are allowed segment by segment. */
const branchName = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(512)
    .regex(/^[A-Za-z0-9._-]+(?:\/[A-Za-z0-9._-]+)*$/, "branch must be a plain branch name")
    .describe("Branch name (example: main)");

const fingerprintSchema = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:+-]*$/, "fingerprint must be a plain identifier")
    .describe("Checkout key fingerprint (example: ab:cd:ef)");

const envName = (): z.ZodString =>
  z
    .string()
    .min(1)
    .max(255)
    .regex(/^[A-Za-z_][A-Za-z0-9_]*$/, "environment variable name")
    .describe("Environment variable name (example: STRIPE_KEY)");

const buildNum = (): z.ZodNumber =>
  z.number().int().nonnegative().describe("Build number (example: 1234)");

const limitField = (): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(1).max(100).optional().describe("Number of builds to return (max 100, default 30)");

const offsetField = (): z.ZodOptional<z.ZodNumber> =>
  z.number().int().min(0).optional().describe("Offset of the first build returned (default 0)");

const filterField = (): z.ZodOptional<z.ZodEnum<["completed", "successful", "failed", "running"]>> =>
  z
    .enum(["completed", "successful", "failed", "running"])
    .optional()
    .describe("Restrict builds by lifecycle state");

const emptySchema = z.object({}).strict();

const projectSchema = (): z.ZodObject<{ username: z.ZodString; project: z.ZodString }> =>
  z
    .object({ username: identifier("username", "gh"), project: identifier("project", "circleci-docs") })
    .strict();

const projectQuerySchema = (): z.ZodObject<{
  username: z.ZodString;
  project: z.ZodString;
  limit: z.ZodOptional<z.ZodNumber>;
  offset: z.ZodOptional<z.ZodNumber>;
  filter: z.ZodOptional<z.ZodEnum<["completed", "successful", "failed", "running"]>>;
}> =>
  z
    .object({
      username: identifier("username", "gh"),
      project: identifier("project", "circleci-docs"),
      limit: limitField(),
      offset: offsetField(),
      filter: filterField(),
    })
    .strict();

const buildSchema = (): z.ZodObject<{
  username: z.ZodString;
  project: z.ZodString;
  build_num: z.ZodNumber;
}> =>
  z
    .object({
      username: identifier("username", "gh"),
      project: identifier("project", "circleci-docs"),
      build_num: buildNum(),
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
export function createMcpTools(client: CircleCIClient): readonly McpTool[] {
  const project = projectSchema();
  const projectQuery = projectQuerySchema();
  const build = buildSchema();

  return [
    {
      name: "get_me",
      description: "Provide information about the signed in CircleCI user (GET /me).",
      method: "GET",
      path: "/me",
      operationId: "get_me",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<User> => client.getMe()),
    },
    {
      name: "get_project_builds",
      description:
        "Build summary for each of the last 30 builds of a single git repo (GET /project/{username}/{project}).",
      method: "GET",
      path: "/project/{username}/{project}",
      operationId: "get_project_builds",
      inputSchema: projectQuery,
      handler: (input) =>
        run(projectQuery, input, async (parsed): Promise<Build[]> =>
          client.getProjectBuilds(
            parsed.username,
            parsed.project,
            { limit: parsed.limit, offset: parsed.offset, filter: parsed.filter }
          )
        ),
    },
    {
      name: "trigger_build",
      description:
        "Trigger a new build for a project and return a summary of the build (POST /project/{username}/{project}).",
      method: "POST",
      path: "/project/{username}/{project}",
      operationId: "trigger_build",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          build_parameters: z
            .record(z.string())
            .optional()
            .describe("Additional environment variables injected into the build"),
          parallel: z.union([z.string(), z.number()]).optional().describe("Number of containers to use"),
          revision: z.string().optional().describe("Specific revision to build"),
          tag: z.string().optional().describe("Tag to build"),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            build_parameters: z.record(z.string()).optional(),
            parallel: z.union([z.string(), z.number()]).optional(),
            revision: z.string().optional(),
            tag: z.string().optional(),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<BuildSummary> =>
          client.triggerBuild(
            parsed.username,
            parsed.project,
            {
              build_parameters: parsed.build_parameters,
              parallel: parsed.parallel,
              revision: parsed.revision,
              tag: parsed.tag,
            }
          )
        );
      },
    },
    {
      name: "clear_build_cache",
      description: "Clear the build cache of a project (DELETE /project/{username}/{project}/build-cache).",
      method: "DELETE",
      path: "/project/{username}/{project}/build-cache",
      operationId: "clear_build_cache",
      inputSchema: project,
      handler: (input) =>
        run(project, input, async (parsed): Promise<StatusMessage> =>
          client.clearBuildCache(parsed.username, parsed.project)
        ),
    },
    {
      name: "list_checkout_keys",
      description: "List the checkout keys of a project (GET /project/{username}/{project}/checkout-key).",
      method: "GET",
      path: "/project/{username}/{project}/checkout-key",
      operationId: "list_checkout_keys",
      inputSchema: project,
      handler: (input) =>
        run(project, input, async (parsed): Promise<CheckoutKey[]> =>
          client.listCheckoutKeys(parsed.username, parsed.project)
        ),
    },
    {
      name: "create_checkout_key",
      description:
        "Create a new checkout key for a project; requires a user API token (POST /project/{username}/{project}/checkout-key).",
      method: "POST",
      path: "/project/{username}/{project}/checkout-key",
      operationId: "create_checkout_key",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          type: z.enum(["deploy-key", "github-user-key"]).describe("Type of key to create"),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            type: z.enum(["deploy-key", "github-user-key"]),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<CheckoutKey> =>
          client.createCheckoutKey(parsed.username, parsed.project, parsed.type)
        );
      },
    },
    {
      name: "delete_checkout_key",
      description:
        "Delete a checkout key by fingerprint (DELETE /project/{username}/{project}/checkout-key/{fingerprint}).",
      method: "DELETE",
      path: "/project/{username}/{project}/checkout-key/{fingerprint}",
      operationId: "delete_checkout_key",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          fingerprint: fingerprintSchema(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            fingerprint: fingerprintSchema(),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<StatusMessage> =>
          client.deleteCheckoutKey(parsed.username, parsed.project, parsed.fingerprint)
        );
      },
    },
    {
      name: "get_checkout_key",
      description:
        "Get a checkout key by fingerprint (GET /project/{username}/{project}/checkout-key/{fingerprint}).",
      method: "GET",
      path: "/project/{username}/{project}/checkout-key/{fingerprint}",
      operationId: "get_checkout_key",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          fingerprint: fingerprintSchema(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            fingerprint: fingerprintSchema(),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<CheckoutKey> =>
          client.getCheckoutKey(parsed.username, parsed.project, parsed.fingerprint)
        );
      },
    },
    {
      name: "list_envvars",
      description:
        "List the environment variables of a project (GET /project/{username}/{project}/envvar).",
      method: "GET",
      path: "/project/{username}/{project}/envvar",
      operationId: "list_envvars",
      inputSchema: project,
      handler: (input) =>
        run(project, input, async (parsed): Promise<EnvVar[]> =>
          client.listEnvVars(parsed.username, parsed.project)
        ),
    },
    {
      name: "create_envvar",
      description:
        "Create a new environment variable for a project (POST /project/{username}/{project}/envvar).",
      method: "POST",
      path: "/project/{username}/{project}/envvar",
      operationId: "create_envvar",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          name: envName(),
          value: z.string().min(1).describe("Value of the environment variable"),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            name: envName(),
            value: z.string().min(1),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<EnvVar> =>
          client.createEnvVar(parsed.username, parsed.project, parsed.name, parsed.value)
        );
      },
    },
    {
      name: "delete_envvar",
      description:
        "Delete the environment variable named `name` (DELETE /project/{username}/{project}/envvar/{name}).",
      method: "DELETE",
      path: "/project/{username}/{project}/envvar/{name}",
      operationId: "delete_envvar",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          name: envName(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            name: envName(),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<StatusMessage> =>
          client.deleteEnvVar(parsed.username, parsed.project, parsed.name)
        );
      },
    },
    {
      name: "get_envvar",
      description:
        "Get the hidden value of the environment variable named `name` (GET /project/{username}/{project}/envvar/{name}).",
      method: "GET",
      path: "/project/{username}/{project}/envvar/{name}",
      operationId: "get_envvar",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          name: envName(),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            name: envName(),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<EnvVar> =>
          client.getEnvVar(parsed.username, parsed.project, parsed.name)
        );
      },
    },
    {
      name: "create_ssh_key",
      description:
        "Create an SSH key used to access external systems (POST /project/{username}/{project}/ssh-key).",
      method: "POST",
      path: "/project/{username}/{project}/ssh-key",
      operationId: "create_ssh_key",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          hostname: z.string().min(1).describe("Host the key grants access to"),
          private_key: z.string().min(1).describe("PEM encoded private key"),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            hostname: z.string().min(1),
            private_key: z.string().min(1),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<StatusMessage> =>
          client.createSshKey(parsed.username, parsed.project, {
            hostname: parsed.hostname,
            private_key: parsed.private_key,
          })
        );
      },
    },
    {
      name: "trigger_build_branch",
      description:
        "Trigger a new build for a branch with optional build parameters (POST /project/{username}/{project}/tree/{branch}).",
      method: "POST",
      path: "/project/{username}/{project}/tree/{branch}",
      operationId: "trigger_build_branch",
      inputSchema: z
        .object({
          username: identifier("username", "gh"),
          project: identifier("project", "circleci-docs"),
          branch: branchName(),
          build_parameters: z.record(z.string()).optional().describe("Extra build environment variables"),
          parallel: z.union([z.string(), z.number()]).optional().describe("Number of containers to use"),
          revision: z.string().optional().describe("Specific revision to build"),
        })
        .strict(),
      handler: (input) => {
        const schema = z
          .object({
            username: identifier("username", "gh"),
            project: identifier("project", "circleci-docs"),
            branch: branchName(),
            build_parameters: z.record(z.string()).optional(),
            parallel: z.union([z.string(), z.number()]).optional(),
            revision: z.string().optional(),
          })
          .strict();
        return run(schema, input, async (parsed): Promise<Build> =>
          client.triggerBuildByBranch(parsed.username, parsed.project, parsed.branch, {
            build_parameters: parsed.build_parameters,
            parallel: parsed.parallel,
            revision: parsed.revision,
          })
        );
      },
    },
    {
      name: "get_build",
      description: "Full details for a single build (GET /project/{username}/{project}/{build_num}).",
      method: "GET",
      path: "/project/{username}/{project}/{build_num}",
      operationId: "get_build",
      inputSchema: build,
      handler: (input) =>
        run(build, input, async (parsed): Promise<BuildDetail> =>
          client.getBuild(parsed.username, parsed.project, parsed.build_num)
        ),
    },
    {
      name: "get_build_artifacts",
      description:
        "List the artifacts produced by a build (GET /project/{username}/{project}/{build_num}/artifacts).",
      method: "GET",
      path: "/project/{username}/{project}/{build_num}/artifacts",
      operationId: "get_build_artifacts",
      inputSchema: build,
      handler: (input) =>
        run(build, input, async (parsed) =>
          client.getBuildArtifacts(parsed.username, parsed.project, parsed.build_num)
        ),
    },
    {
      name: "cancel_build",
      description: "Cancel a build (POST /project/{username}/{project}/{build_num}/cancel).",
      method: "POST",
      path: "/project/{username}/{project}/{build_num}/cancel",
      operationId: "cancel_build",
      inputSchema: build,
      handler: (input) =>
        run(build, input, async (parsed): Promise<Build> =>
          client.cancelBuild(parsed.username, parsed.project, parsed.build_num)
        ),
    },
    {
      name: "retry_build",
      description: "Retry a build (POST /project/{username}/{project}/{build_num}/retry).",
      method: "POST",
      path: "/project/{username}/{project}/{build_num}/retry",
      operationId: "retry_build",
      inputSchema: build,
      handler: (input) =>
        run(build, input, async (parsed): Promise<Build> =>
          client.retryBuild(parsed.username, parsed.project, parsed.build_num)
        ),
    },
    {
      name: "get_build_tests",
      description:
        "Provide test metadata for a build (GET /project/{username}/{project}/{build_num}/tests).",
      method: "GET",
      path: "/project/{username}/{project}/{build_num}/tests",
      operationId: "get_build_tests",
      inputSchema: build,
      handler: (input) =>
        run(build, input, async (parsed): Promise<TestMetadata> =>
          client.getBuildTests(parsed.username, parsed.project, parsed.build_num)
        ),
    },
    {
      name: "list_projects",
      description: "List all projects the user follows on CircleCI (GET /projects).",
      method: "GET",
      path: "/projects",
      operationId: "list_projects",
      inputSchema: emptySchema,
      handler: (input) => run(emptySchema, input, async (): Promise<Project[]> => client.listProjects()),
    },
    {
      name: "get_recent_builds",
      description:
        "Build summary for each of the last 30 recent builds, ordered by build number (GET /recent-builds).",
      method: "GET",
      path: "/recent-builds",
      operationId: "get_recent_builds",
      inputSchema: z
        .object({ limit: limitField(), offset: offsetField() })
        .strict(),
      handler: (input) => {
        const schema = z.object({ limit: limitField(), offset: offsetField() }).strict();
        return run(schema, input, async (parsed): Promise<Build[]> =>
          client.getRecentBuilds({ limit: parsed.limit, offset: parsed.offset })
        );
      },
    },
    {
      name: "add_heroku_key",
      description:
        "Add a Heroku API key to CircleCI; the key is sent as the `apikey` form parameter (POST /user/heroku-key).",
      method: "POST",
      path: "/user/heroku-key",
      operationId: "add_heroku_key",
      inputSchema: z
        .object({ apikey: z.string().min(1).describe("Heroku API key") })
        .strict(),
      handler: (input) => {
        const schema = z.object({ apikey: z.string().min(1) }).strict();
        return run(schema, input, async (parsed): Promise<StatusMessage> =>
          client.addHerokuKey(parsed.apikey)
        );
      },
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: CircleCIClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new CircleCIClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new CircleCIClient());

export type { ClientOptions };
