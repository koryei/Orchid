import { z } from "zod";
import {
  ApiError,
  AppConfigClient,
  type ClientOptions,
  type JsonValue,
  type PathParams,
  type Query,
  type QueryValue,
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

/** Semantic MCP server exposing every operation of Amazon AppConfig. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** One OpenAPI operation, described declaratively. */
interface OpDef {
  readonly operationId: string;
  readonly method: string;
  readonly path: string;
  readonly description: string;
  readonly pathParams?: readonly string[];
  readonly queryParams?: readonly string[];
  readonly body?: boolean;
}

const NUMERIC_PATH_PARAMS = new Set(["VersionNumber", "DeploymentNumber"]);
const INTEGER_QUERY_PARAMS = new Set([
  "max_results",
  "version",
  "version_number",
  "extension_version_number",
]);

const SERVER_NAME = "apisguru-apis-amazonaws.com-appconfig-2019-10-09-openapi";
const SERVER_VERSION = "2019-10-09";

const APP = "/applications/{ApplicationId}";
const PROFILE = `${APP}/configurationprofiles/{ConfigurationProfileId}`;
const ENV = `${APP}/environments/{EnvironmentId}`;
const STRATEGY = "/deploymentstrategies/{DeploymentStrategyId}";
const EXTENSION = "/extensions/{ExtensionIdentifier}";
const ASSOCIATION = "/extensionassociations/{ExtensionAssociationId}";
const VERSIONS = `${PROFILE}/hostedconfigurationversions`;
const DEPLOYMENTS = `${ENV}/deployments`;
const TAGS = "/tags/{ResourceArn}";
const LIST_QUERY = ["max_results", "next_token", "MaxResults", "NextToken"] as const;

/** Every `(METHOD, path)` pair of the AppConfig OpenAPI document. */
const OPS: readonly OpDef[] = [
  {
    operationId: "CreateApplication",
    method: "POST",
    path: "/applications",
    description: "Create an AppConfig application (an organizational construct).",
    body: true,
  },
  {
    operationId: "ListApplications",
    method: "GET",
    path: "/applications",
    description: "List all applications in the account.",
    queryParams: LIST_QUERY,
  },
  {
    operationId: "CreateConfigurationProfile",
    method: "POST",
    path: `${APP}/configurationprofiles`,
    description: "Create a configuration profile pointing at a configuration source.",
    pathParams: ["ApplicationId"],
    body: true,
  },
  {
    operationId: "ListConfigurationProfiles",
    method: "GET",
    path: `${APP}/configurationprofiles`,
    description: "List the configuration profiles of an application.",
    pathParams: ["ApplicationId"],
    queryParams: [...LIST_QUERY, "type"],
  },
  {
    operationId: "CreateDeploymentStrategy",
    method: "POST",
    path: "/deploymentstrategies",
    description: "Create a deployment strategy (duration, growth, bake time).",
    body: true,
  },
  {
    operationId: "ListDeploymentStrategies",
    method: "GET",
    path: "/deploymentstrategies",
    description: "List deployment strategies.",
    queryParams: LIST_QUERY,
  },
  {
    operationId: "CreateEnvironment",
    method: "POST",
    path: `${APP}/environments`,
    description: "Create an environment (a deployment group of targets).",
    pathParams: ["ApplicationId"],
    body: true,
  },
  {
    operationId: "ListEnvironments",
    method: "GET",
    path: `${APP}/environments`,
    description: "List the environments of an application.",
    pathParams: ["ApplicationId"],
    queryParams: LIST_QUERY,
  },
  {
    operationId: "CreateExtension",
    method: "POST",
    path: "/extensions",
    description: "Create an AppConfig extension.",
    body: true,
  },
  {
    operationId: "ListExtensions",
    method: "GET",
    path: "/extensions",
    description: "List all extensions in the account.",
    queryParams: [...LIST_QUERY, "name"],
  },
  {
    operationId: "CreateExtensionAssociation",
    method: "POST",
    path: "/extensionassociations",
    description: "Associate an extension with an application, environment or profile.",
    body: true,
  },
  {
    operationId: "ListExtensionAssociations",
    method: "GET",
    path: "/extensionassociations",
    description: "List all extension associations in the account.",
    queryParams: [
      ...LIST_QUERY,
      "resource_identifier",
      "extension_identifier",
      "extension_version_number",
    ],
  },
  {
    operationId: "CreateHostedConfigurationVersion",
    method: "POST",
    path: `${VERSIONS}#Content-Type`,
    description: "Create a version in the hosted configuration store.",
    pathParams: ["ApplicationId", "ConfigurationProfileId"],
    body: true,
  },
  {
    operationId: "DeleteApplication",
    method: "DELETE",
    path: APP,
    description: "Delete an application.",
    pathParams: ["ApplicationId"],
  },
  {
    operationId: "GetApplication",
    method: "GET",
    path: APP,
    description: "Retrieve information about an application.",
    pathParams: ["ApplicationId"],
  },
  {
    operationId: "UpdateApplication",
    method: "PATCH",
    path: APP,
    description: "Update an application's name or description.",
    pathParams: ["ApplicationId"],
    body: true,
  },
  {
    operationId: "DeleteConfigurationProfile",
    method: "DELETE",
    path: PROFILE,
    description: "Delete a configuration profile.",
    pathParams: ["ApplicationId", "ConfigurationProfileId"],
  },
  {
    operationId: "GetConfigurationProfile",
    method: "GET",
    path: PROFILE,
    description: "Retrieve information about a configuration profile.",
    pathParams: ["ApplicationId", "ConfigurationProfileId"],
  },
  {
    operationId: "UpdateConfigurationProfile",
    method: "PATCH",
    path: PROFILE,
    description: "Update a configuration profile.",
    pathParams: ["ApplicationId", "ConfigurationProfileId"],
    body: true,
  },
  {
    operationId: "DeleteDeploymentStrategy",
    method: "DELETE",
    path: "/deployementstrategies/{DeploymentStrategyId}",
    description: "Delete a deployment strategy.",
    pathParams: ["DeploymentStrategyId"],
  },
  {
    operationId: "DeleteEnvironment",
    method: "DELETE",
    path: ENV,
    description: "Delete an environment.",
    pathParams: ["ApplicationId", "EnvironmentId"],
  },
  {
    operationId: "GetEnvironment",
    method: "GET",
    path: ENV,
    description: "Retrieve information about an environment.",
    pathParams: ["ApplicationId", "EnvironmentId"],
  },
  {
    operationId: "UpdateEnvironment",
    method: "PATCH",
    path: ENV,
    description: "Update an environment.",
    pathParams: ["ApplicationId", "EnvironmentId"],
    body: true,
  },
  {
    operationId: "DeleteExtension",
    method: "DELETE",
    path: EXTENSION,
    description: "Delete an extension (after its associations are deleted).",
    pathParams: ["ExtensionIdentifier"],
    queryParams: ["version"],
  },
  {
    operationId: "GetExtension",
    method: "GET",
    path: EXTENSION,
    description: "Return information about an extension.",
    pathParams: ["ExtensionIdentifier"],
    queryParams: ["version_number"],
  },
  {
    operationId: "UpdateExtension",
    method: "PATCH",
    path: EXTENSION,
    description: "Update an extension.",
    pathParams: ["ExtensionIdentifier"],
    body: true,
  },
  {
    operationId: "DeleteExtensionAssociation",
    method: "DELETE",
    path: ASSOCIATION,
    description: "Delete an extension association.",
    pathParams: ["ExtensionAssociationId"],
  },
  {
    operationId: "GetExtensionAssociation",
    method: "GET",
    path: ASSOCIATION,
    description: "Return information about an extension association.",
    pathParams: ["ExtensionAssociationId"],
  },
  {
    operationId: "UpdateExtensionAssociation",
    method: "PATCH",
    path: ASSOCIATION,
    description: "Update an extension association.",
    pathParams: ["ExtensionAssociationId"],
    body: true,
  },
  {
    operationId: "DeleteHostedConfigurationVersion",
    method: "DELETE",
    path: `${VERSIONS}/{VersionNumber}`,
    description: "Delete a hosted configuration version.",
    pathParams: ["ApplicationId", "ConfigurationProfileId", "VersionNumber"],
  },
  {
    operationId: "GetHostedConfigurationVersion",
    method: "GET",
    path: `${VERSIONS}/{VersionNumber}`,
    description: "Retrieve a specific hosted configuration version.",
    pathParams: ["ApplicationId", "ConfigurationProfileId", "VersionNumber"],
  },
  {
    operationId: "GetConfiguration",
    method: "GET",
    path: "/applications/{Application}/environments/{Environment}/configurations/{Configuration}#client_id",
    description: "(Deprecated) Retrieve the latest deployed configuration for a client.",
    pathParams: ["Application", "Environment", "Configuration"],
    queryParams: ["client_id", "client_configuration_version"],
  },
  {
    operationId: "GetDeployment",
    method: "GET",
    path: `${DEPLOYMENTS}/{DeploymentNumber}`,
    description: "Retrieve information about a deployment.",
    pathParams: ["ApplicationId", "EnvironmentId", "DeploymentNumber"],
  },
  {
    operationId: "StopDeployment",
    method: "DELETE",
    path: `${DEPLOYMENTS}/{DeploymentNumber}`,
    description: "Stop a running deployment, moving it to ROLLED_BACK.",
    pathParams: ["ApplicationId", "EnvironmentId", "DeploymentNumber"],
  },
  {
    operationId: "GetDeploymentStrategy",
    method: "GET",
    path: STRATEGY,
    description: "Retrieve information about a deployment strategy.",
    pathParams: ["DeploymentStrategyId"],
  },
  {
    operationId: "UpdateDeploymentStrategy",
    method: "PATCH",
    path: STRATEGY,
    description: "Update a deployment strategy.",
    pathParams: ["DeploymentStrategyId"],
    body: true,
  },
  {
    operationId: "ListDeployments",
    method: "GET",
    path: DEPLOYMENTS,
    description: "List deployments for an environment in descending order.",
    pathParams: ["ApplicationId", "EnvironmentId"],
    queryParams: LIST_QUERY,
  },
  {
    operationId: "StartDeployment",
    method: "POST",
    path: DEPLOYMENTS,
    description: "Start a deployment of a configuration version.",
    pathParams: ["ApplicationId", "EnvironmentId"],
    body: true,
  },
  {
    operationId: "ListHostedConfigurationVersions",
    method: "GET",
    path: VERSIONS,
    description: "List hosted configuration versions by version.",
    pathParams: ["ApplicationId", "ConfigurationProfileId"],
    queryParams: [...LIST_QUERY, "version_label"],
  },
  {
    operationId: "ListTagsForResource",
    method: "GET",
    path: TAGS,
    description: "Retrieve the key-value tags assigned to a resource.",
    pathParams: ["ResourceArn"],
  },
  {
    operationId: "TagResource",
    method: "POST",
    path: TAGS,
    description: "Assign metadata tags to an AppConfig resource.",
    pathParams: ["ResourceArn"],
    body: true,
  },
  {
    operationId: "UntagResource",
    method: "DELETE",
    path: `${TAGS}#tagKeys`,
    description: "Delete tag keys and values from an AppConfig resource.",
    pathParams: ["ResourceArn"],
    queryParams: ["tagKeys"],
  },
  {
    operationId: "ValidateConfiguration",
    method: "POST",
    path: `${PROFILE}/validators#configuration_version`,
    description: "Validate a configuration using the profile's validators.",
    pathParams: ["ApplicationId", "ConfigurationProfileId"],
    queryParams: ["configuration_version"],
  },
];

function snakeCase(value: string): string {
  return value
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();
}

function pathParamSchema(name: string): z.ZodTypeAny {
  return NUMERIC_PATH_PARAMS.has(name)
    ? z.number().int().describe(`Path parameter ${name}`)
    : z.string().min(1).describe(`Path parameter ${name}`);
}

function queryParamSchema(name: string): z.ZodTypeAny {
  if (name === "tagKeys") {
    return z.array(z.string().min(1).max(128)).max(50).optional().describe("Tag keys to delete");
  }
  if (INTEGER_QUERY_PARAMS.has(name)) {
    return z.number().int().min(0).optional().describe(`Query parameter ${name}`);
  }
  return z.string().optional().describe(`Query parameter ${name}`);
}

function buildSchema(op: OpDef): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const name of op.pathParams ?? []) {
    shape[name] = pathParamSchema(name);
  }
  for (const name of op.queryParams ?? []) {
    shape[name] = queryParamSchema(name);
  }
  if (op.body) {
    shape.body = z.record(z.unknown()).optional().describe("JSON request body");
  }
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined
      ? "null"
      : typeof data === "string"
        ? data
        : (JSON.stringify(data) ?? "null");
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input - ${issues.join("; ")}` }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === "string");
}

function toPathParams(op: OpDef, data: Record<string, unknown>): PathParams {
  const out: Record<string, string | number> = {};
  for (const name of op.pathParams ?? []) {
    const value = data[name];
    if (typeof value === "string" || typeof value === "number") {
      out[name] = value;
    }
  }
  return out;
}

function toQuery(op: OpDef, data: Record<string, unknown>): Query {
  const out: Record<string, QueryValue> = {};
  for (const name of op.queryParams ?? []) {
    const value = data[name];
    if (typeof value === "string" || typeof value === "number") {
      out[name] = value;
    } else if (isStringArray(value)) {
      out[name] = value;
    }
  }
  return out;
}

function toBody(op: OpDef, data: Record<string, unknown>): JsonValue | undefined {
  if (!op.body || data.body === undefined) {
    return undefined;
  }
  return data.body as JsonValue;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AppConfigClient): readonly McpTool[] {
  return OPS.map((op) => {
    const schema = buildSchema(op);
    return {
      name: snakeCase(op.operationId),
      description: `${op.description} (${op.method} ${op.path.split("#")[0] ?? op.path})`,
      method: op.method,
      path: op.path,
      operationId: op.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input);
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as Record<string, unknown>;
        const body = toBody(op, data);
        try {
          const result = await client.invoke(op.method, op.path, toPathParams(op, data), {
            query: toQuery(op, data),
            ...(body === undefined ? {} : { body }),
          });
          return textResult(result);
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AppConfigClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AppConfigClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AppConfigClient());

export type { ClientOptions };
