import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PageParams,
} from "./client";
import {
  assertSafeMcpInput,
  redactAuthPatterns,
  safeRecord,
} from "./guards";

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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Twilio Serverless API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-twilio.com-twilio_serverless_v1-1.55.0-openapi";
const SERVER_VERSION = "1.55.0";

const PAGE_SHAPE: Record<string, z.ZodTypeAny> = {
  PageSize: z.number().int().min(1).max(1000).optional(),
  Page: z.number().int().min(0).optional(),
  PageToken: z.string().min(1).max(1024).optional(),
};

const SEGMENT_PATTERN = /^[^/\\\u0000-\u001f\u007f]+$/;

const SID = z
  .string()
  .min(1)
  .max(128)
  .regex(SEGMENT_PATTERN, "Must be a single URL path segment")
  .refine((value) => value !== "." && value !== "..", "Dot segments are not allowed")
  .describe("Twilio resource SID, e.g. ZS00000000000000000000000000000000");

const SHORT_TEXT = z.string().min(1).max(255);
const OPTIONAL_TEXT = z.string().min(1).max(450);

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "204 No Content" }] };
  }
  const text = typeof data === "string" ? data : JSON.stringify(data);
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  const raw = error instanceof Error ? error.message : "Unknown error";
  const message = redactAuthPatterns(raw);
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: status > 0 ? `${status}: ${message}` : message }],
    isError: true,
  };
}

function buildSchema(
  pathParams: readonly string[],
  extra: Record<string, z.ZodTypeAny>
): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = Object.create(null) as Record<string, z.ZodTypeAny>;
  for (const name of pathParams) {
    shape[name] = SID.describe(`Path parameter ${name}`);
  }
  for (const [key, value] of Object.entries(extra)) {
    shape[key] = value;
  }
  return z.object(shape).strict();
}

function str(values: Record<string, unknown>, key: string): string {
  const value = values[key];
  if (typeof value !== "string" || value.length === 0) {
    throw new Error(`Missing required string parameter: ${key}`);
  }
  return value;
}

function strOpt(values: Record<string, unknown>, key: string): string | undefined {
  const value = values[key];
  return typeof value === "string" ? value : undefined;
}

function numOpt(values: Record<string, unknown>, key: string): number | undefined {
  const value = values[key];
  return typeof value === "number" ? value : undefined;
}

function boolOpt(values: Record<string, unknown>, key: string): boolean | undefined {
  const value = values[key];
  return typeof value === "boolean" ? value : undefined;
}

function arrOpt(values: Record<string, unknown>, key: string): string[] | undefined {
  const value = values[key];
  if (!Array.isArray(value)) {
    return undefined;
  }
  return value.filter((entry): entry is string => typeof entry === "string");
}

function page(values: Record<string, unknown>): PageParams {
  return {
    PageSize: numOpt(values, "PageSize"),
    Page: numOpt(values, "Page"),
    PageToken: strOpt(values, "PageToken"),
  };
}

interface ToolConfig {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly pathParams?: readonly string[];
  readonly extra?: Record<string, z.ZodTypeAny>;
  readonly execute: (values: Record<string, unknown>) => Promise<unknown>;
}

function makeTool(config: ToolConfig): McpTool {
  const pathParams = config.pathParams ?? [];
  const schema = buildSchema(pathParams, config.extra ?? {});
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    operationId: config.operationId,
    inputSchema: schema,
    handler: async (input: unknown): Promise<McpToolResult> => {
      let parsed: Record<string, unknown>;
      try {
        assertSafeMcpInput(input);
        parsed = schema.parse(input);
      } catch (error) {
        return errorResult(error);
      }
      try {
        return textResult(await config.execute(parsed));
      } catch (error) {
        return errorResult(error);
      }
    },
  };
}

const SERVICE = "/v1/Services/{ServiceSid}";
const ASSET = `${SERVICE}/Assets/{Sid}`;
const ASSET_VERSION = `${SERVICE}/Assets/{AssetSid}/Versions/{Sid}`;
const BUILD = `${SERVICE}/Builds/{Sid}`;
const ENVIRONMENT = `${SERVICE}/Environments/{Sid}`;
const DEPLOYMENT = `${SERVICE}/Environments/{EnvironmentSid}/Deployments/{Sid}`;
const LOG = `${SERVICE}/Environments/{EnvironmentSid}/Logs/{Sid}`;
const VARIABLE = `${SERVICE}/Environments/{EnvironmentSid}/Variables/{Sid}`;
const FUNCTION = `${SERVICE}/Functions/{Sid}`;
const FUNCTION_VERSION = `${SERVICE}/Functions/{FunctionSid}/Versions/{Sid}`;

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    makeTool({
      name: "list_service",
      description: "Retrieve a list of all Serverless Services.",
      method: "GET",
      path: "/v1/Services",
      operationId: "ListService",
      extra: { ...PAGE_SHAPE },
      execute: async (v) => client.listService(page(v)),
    }),
    makeTool({
      name: "create_service",
      description: "Create a new Serverless Service resource.",
      method: "POST",
      path: "/v1/Services",
      operationId: "CreateService",
      extra: {
        UniqueName: z.string().min(1).max(50),
        FriendlyName: SHORT_TEXT,
        IncludeCredentials: z.boolean().optional(),
        UiEditable: z.boolean().optional(),
      },
      execute: async (v) =>
        client.createService({
          UniqueName: str(v, "UniqueName"),
          FriendlyName: str(v, "FriendlyName"),
          IncludeCredentials: boolOpt(v, "IncludeCredentials"),
          UiEditable: boolOpt(v, "UiEditable"),
        }),
    }),
    makeTool({
      name: "list_asset",
      description: "Retrieve a list of all Assets of a Service.",
      method: "GET",
      path: `${SERVICE}/Assets`,
      operationId: "ListAsset",
      pathParams: ["ServiceSid"],
      extra: { ...PAGE_SHAPE },
      execute: async (v) => client.listAsset(str(v, "ServiceSid"), page(v)),
    }),
    makeTool({
      name: "create_asset",
      description: "Create a new Asset resource under a Service.",
      method: "POST",
      path: `${SERVICE}/Assets`,
      operationId: "CreateAsset",
      pathParams: ["ServiceSid"],
      extra: { FriendlyName: SHORT_TEXT },
      execute: async (v) =>
        client.createAsset(str(v, "ServiceSid"), { FriendlyName: str(v, "FriendlyName") }),
    }),
    makeTool({
      name: "list_asset_version",
      description: "Retrieve a list of all Asset Versions of an Asset.",
      method: "GET",
      path: `${SERVICE}/Assets/{AssetSid}/Versions`,
      operationId: "ListAssetVersion",
      pathParams: ["ServiceSid", "AssetSid"],
      extra: { ...PAGE_SHAPE },
      execute: async (v) =>
        client.listAssetVersion(str(v, "ServiceSid"), str(v, "AssetSid"), page(v)),
    }),
    makeTool({
      name: "fetch_asset_version",
      description: "Retrieve a specific Asset Version.",
      method: "GET",
      path: ASSET_VERSION,
      operationId: "FetchAssetVersion",
      pathParams: ["ServiceSid", "AssetSid", "Sid"],
      execute: async (v) =>
        client.fetchAssetVersion(str(v, "ServiceSid"), str(v, "AssetSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "delete_asset",
      description: "Delete an Asset resource.",
      method: "DELETE",
      path: ASSET,
      operationId: "DeleteAsset",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.deleteAsset(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "fetch_asset",
      description: "Retrieve a specific Asset resource.",
      method: "GET",
      path: ASSET,
      operationId: "FetchAsset",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.fetchAsset(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "update_asset",
      description: "Update a specific Asset resource.",
      method: "POST",
      path: ASSET,
      operationId: "UpdateAsset",
      pathParams: ["ServiceSid", "Sid"],
      extra: { FriendlyName: SHORT_TEXT },
      execute: async (v) =>
        client.updateAsset(str(v, "ServiceSid"), str(v, "Sid"), {
          FriendlyName: str(v, "FriendlyName"),
        }),
    }),
    makeTool({
      name: "list_build",
      description: "Retrieve a list of all Builds of a Service.",
      method: "GET",
      path: `${SERVICE}/Builds`,
      operationId: "ListBuild",
      pathParams: ["ServiceSid"],
      extra: { ...PAGE_SHAPE },
      execute: async (v) => client.listBuild(str(v, "ServiceSid"), page(v)),
    }),
    makeTool({
      name: "create_build",
      description: "Create a new Build resource from Function and Asset Versions.",
      method: "POST",
      path: `${SERVICE}/Builds`,
      operationId: "CreateBuild",
      pathParams: ["ServiceSid"],
      extra: {
        AssetVersions: z.array(z.string().min(1).max(128)).max(200).optional(),
        Dependencies: z.string().max(4096).optional(),
        FunctionVersions: z.array(z.string().min(1).max(128)).max(200).optional(),
        Runtime: z.string().max(64).optional(),
      },
      execute: async (v) =>
        client.createBuild(str(v, "ServiceSid"), {
          AssetVersions: arrOpt(v, "AssetVersions"),
          Dependencies: strOpt(v, "Dependencies"),
          FunctionVersions: arrOpt(v, "FunctionVersions"),
          Runtime: strOpt(v, "Runtime"),
        }),
    }),
    makeTool({
      name: "delete_build",
      description: "Delete a Build resource.",
      method: "DELETE",
      path: BUILD,
      operationId: "DeleteBuild",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.deleteBuild(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "fetch_build",
      description: "Retrieve a specific Build resource.",
      method: "GET",
      path: BUILD,
      operationId: "FetchBuild",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.fetchBuild(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "fetch_build_status",
      description: "Retrieve the status of a specific Build resource.",
      method: "GET",
      path: `${BUILD}/Status`,
      operationId: "FetchBuildStatus",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.fetchBuildStatus(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "list_environment",
      description: "Retrieve a list of all Environments of a Service.",
      method: "GET",
      path: `${SERVICE}/Environments`,
      operationId: "ListEnvironment",
      pathParams: ["ServiceSid"],
      extra: { ...PAGE_SHAPE },
      execute: async (v) => client.listEnvironment(str(v, "ServiceSid"), page(v)),
    }),
    makeTool({
      name: "create_environment",
      description: "Create a new Environment under a Service.",
      method: "POST",
      path: `${SERVICE}/Environments`,
      operationId: "CreateEnvironment",
      pathParams: ["ServiceSid"],
      extra: {
        UniqueName: z.string().min(1).max(100),
        DomainSuffix: z.string().min(1).max(16).optional(),
      },
      execute: async (v) =>
        client.createEnvironment(str(v, "ServiceSid"), {
          UniqueName: str(v, "UniqueName"),
          DomainSuffix: strOpt(v, "DomainSuffix"),
        }),
    }),
    makeTool({
      name: "list_deployment",
      description: "Retrieve a list of all Deployments of an Environment.",
      method: "GET",
      path: `${SERVICE}/Environments/{EnvironmentSid}/Deployments`,
      operationId: "ListDeployment",
      pathParams: ["ServiceSid", "EnvironmentSid"],
      extra: { ...PAGE_SHAPE },
      execute: async (v) =>
        client.listDeployment(str(v, "ServiceSid"), str(v, "EnvironmentSid"), page(v)),
    }),
    makeTool({
      name: "create_deployment",
      description: "Create a new Deployment publishing a Build to an Environment.",
      method: "POST",
      path: `${SERVICE}/Environments/{EnvironmentSid}/Deployments`,
      operationId: "CreateDeployment",
      pathParams: ["ServiceSid", "EnvironmentSid"],
      extra: { BuildSid: z.string().min(1).max(128).optional() },
      execute: async (v) =>
        client.createDeployment(str(v, "ServiceSid"), str(v, "EnvironmentSid"), {
          BuildSid: strOpt(v, "BuildSid"),
        }),
    }),
    makeTool({
      name: "fetch_deployment",
      description: "Retrieve a specific Deployment.",
      method: "GET",
      path: DEPLOYMENT,
      operationId: "FetchDeployment",
      pathParams: ["ServiceSid", "EnvironmentSid", "Sid"],
      execute: async (v) =>
        client.fetchDeployment(str(v, "ServiceSid"), str(v, "EnvironmentSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "list_log",
      description: "Retrieve a list of all Logs of an Environment.",
      method: "GET",
      path: `${SERVICE}/Environments/{EnvironmentSid}/Logs`,
      operationId: "ListLog",
      pathParams: ["ServiceSid", "EnvironmentSid"],
      extra: {
        FunctionSid: z.string().min(1).max(128).optional(),
        StartDate: z.string().min(1).max(64).optional(),
        EndDate: z.string().min(1).max(64).optional(),
        ...PAGE_SHAPE,
      },
      execute: async (v) =>
        client.listLog(str(v, "ServiceSid"), str(v, "EnvironmentSid"), {
          ...page(v),
          FunctionSid: strOpt(v, "FunctionSid"),
          StartDate: strOpt(v, "StartDate"),
          EndDate: strOpt(v, "EndDate"),
        }),
    }),
    makeTool({
      name: "fetch_log",
      description: "Retrieve a specific Log.",
      method: "GET",
      path: LOG,
      operationId: "FetchLog",
      pathParams: ["ServiceSid", "EnvironmentSid", "Sid"],
      execute: async (v) =>
        client.fetchLog(str(v, "ServiceSid"), str(v, "EnvironmentSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "list_variable",
      description: "Retrieve a list of all Variables of an Environment.",
      method: "GET",
      path: `${SERVICE}/Environments/{EnvironmentSid}/Variables`,
      operationId: "ListVariable",
      pathParams: ["ServiceSid", "EnvironmentSid"],
      extra: { ...PAGE_SHAPE },
      execute: async (v) =>
        client.listVariable(str(v, "ServiceSid"), str(v, "EnvironmentSid"), page(v)),
    }),
    makeTool({
      name: "create_variable",
      description: "Create a new Environment Variable.",
      method: "POST",
      path: `${SERVICE}/Environments/{EnvironmentSid}/Variables`,
      operationId: "CreateVariable",
      pathParams: ["ServiceSid", "EnvironmentSid"],
      extra: { Key: z.string().min(1).max(128), Value: OPTIONAL_TEXT },
      execute: async (v) =>
        client.createVariable(str(v, "ServiceSid"), str(v, "EnvironmentSid"), {
          Key: str(v, "Key"),
          Value: str(v, "Value"),
        }),
    }),
    makeTool({
      name: "delete_variable",
      description: "Delete a specific Environment Variable.",
      method: "DELETE",
      path: VARIABLE,
      operationId: "DeleteVariable",
      pathParams: ["ServiceSid", "EnvironmentSid", "Sid"],
      execute: async (v) =>
        client.deleteVariable(str(v, "ServiceSid"), str(v, "EnvironmentSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "fetch_variable",
      description: "Retrieve a specific Environment Variable.",
      method: "GET",
      path: VARIABLE,
      operationId: "FetchVariable",
      pathParams: ["ServiceSid", "EnvironmentSid", "Sid"],
      execute: async (v) =>
        client.fetchVariable(str(v, "ServiceSid"), str(v, "EnvironmentSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "update_variable",
      description: "Update a specific Environment Variable.",
      method: "POST",
      path: VARIABLE,
      operationId: "UpdateVariable",
      pathParams: ["ServiceSid", "EnvironmentSid", "Sid"],
      extra: { Key: z.string().min(1).max(128).optional(), Value: OPTIONAL_TEXT.optional() },
      execute: async (v) =>
        client.updateVariable(str(v, "ServiceSid"), str(v, "EnvironmentSid"), str(v, "Sid"), {
          Key: strOpt(v, "Key"),
          Value: strOpt(v, "Value"),
        }),
    }),
    makeTool({
      name: "delete_environment",
      description: "Delete a specific Environment.",
      method: "DELETE",
      path: ENVIRONMENT,
      operationId: "DeleteEnvironment",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.deleteEnvironment(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "fetch_environment",
      description: "Retrieve a specific Environment.",
      method: "GET",
      path: ENVIRONMENT,
      operationId: "FetchEnvironment",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.fetchEnvironment(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "list_function",
      description: "Retrieve a list of all Functions of a Service.",
      method: "GET",
      path: `${SERVICE}/Functions`,
      operationId: "ListFunction",
      pathParams: ["ServiceSid"],
      extra: { ...PAGE_SHAPE },
      execute: async (v) => client.listFunction(str(v, "ServiceSid"), page(v)),
    }),
    makeTool({
      name: "create_function",
      description: "Create a new Function resource under a Service.",
      method: "POST",
      path: `${SERVICE}/Functions`,
      operationId: "CreateFunction",
      pathParams: ["ServiceSid"],
      extra: { FriendlyName: SHORT_TEXT },
      execute: async (v) =>
        client.createFunction(str(v, "ServiceSid"), { FriendlyName: str(v, "FriendlyName") }),
    }),
    makeTool({
      name: "list_function_version",
      description: "Retrieve a list of all Function Versions of a Function.",
      method: "GET",
      path: `${SERVICE}/Functions/{FunctionSid}/Versions`,
      operationId: "ListFunctionVersion",
      pathParams: ["ServiceSid", "FunctionSid"],
      extra: { ...PAGE_SHAPE },
      execute: async (v) =>
        client.listFunctionVersion(str(v, "ServiceSid"), str(v, "FunctionSid"), page(v)),
    }),
    makeTool({
      name: "fetch_function_version",
      description: "Retrieve a specific Function Version.",
      method: "GET",
      path: FUNCTION_VERSION,
      operationId: "FetchFunctionVersion",
      pathParams: ["ServiceSid", "FunctionSid", "Sid"],
      execute: async (v) =>
        client.fetchFunctionVersion(str(v, "ServiceSid"), str(v, "FunctionSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "fetch_function_version_content",
      description: "Retrieve the content of a specific Function Version.",
      method: "GET",
      path: `${FUNCTION_VERSION}/Content`,
      operationId: "FetchFunctionVersionContent",
      pathParams: ["ServiceSid", "FunctionSid", "Sid"],
      execute: async (v) =>
        client.fetchFunctionVersionContent(
          str(v, "ServiceSid"),
          str(v, "FunctionSid"),
          str(v, "Sid")
        ),
    }),
    makeTool({
      name: "delete_function",
      description: "Delete a Function resource.",
      method: "DELETE",
      path: FUNCTION,
      operationId: "DeleteFunction",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.deleteFunction(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "fetch_function",
      description: "Retrieve a specific Function resource.",
      method: "GET",
      path: FUNCTION,
      operationId: "FetchFunction",
      pathParams: ["ServiceSid", "Sid"],
      execute: async (v) => client.fetchFunction(str(v, "ServiceSid"), str(v, "Sid")),
    }),
    makeTool({
      name: "update_function",
      description: "Update a specific Function resource.",
      method: "POST",
      path: FUNCTION,
      operationId: "UpdateFunction",
      pathParams: ["ServiceSid", "Sid"],
      extra: { FriendlyName: SHORT_TEXT },
      execute: async (v) =>
        client.updateFunction(str(v, "ServiceSid"), str(v, "Sid"), {
          FriendlyName: str(v, "FriendlyName"),
        }),
    }),
    makeTool({
      name: "delete_service",
      description: "Delete a Service resource.",
      method: "DELETE",
      path: "/v1/Services/{Sid}",
      operationId: "DeleteService",
      pathParams: ["Sid"],
      execute: async (v) => client.deleteService(str(v, "Sid")),
    }),
    makeTool({
      name: "fetch_service",
      description: "Retrieve a specific Service resource.",
      method: "GET",
      path: "/v1/Services/{Sid}",
      operationId: "FetchService",
      pathParams: ["Sid"],
      execute: async (v) => client.fetchService(str(v, "Sid")),
    }),
    makeTool({
      name: "update_service",
      description: "Update a specific Service resource.",
      method: "POST",
      path: "/v1/Services/{Sid}",
      operationId: "UpdateService",
      pathParams: ["Sid"],
      extra: {
        FriendlyName: SHORT_TEXT.optional(),
        IncludeCredentials: z.boolean().optional(),
        UiEditable: z.boolean().optional(),
      },
      execute: async (v) =>
        client.updateService(str(v, "Sid"), {
          FriendlyName: strOpt(v, "FriendlyName"),
          IncludeCredentials: boolOpt(v, "IncludeCredentials"),
          UiEditable: boolOpt(v, "UiEditable"),
        }),
    }),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  const registry = safeRecord(Object.fromEntries(tools.map((tool) => [tool.name, tool])));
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
      const tool = registry[name];
      if (!tool) {
        return { content: [{ type: "text", text: "Unknown tool" }], isError: true };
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
