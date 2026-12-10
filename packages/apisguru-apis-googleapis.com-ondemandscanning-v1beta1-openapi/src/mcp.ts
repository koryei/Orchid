import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type AnalyzePackagesRequest,
  type ClientOptions,
  type Empty,
  type ListOperationsResponse,
  type ListVulnerabilitiesResponse,
  type Operation,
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

/** Semantic MCP server exposing every operation of the On-Demand Scanning API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-ondemandscanning-v1beta1-openapi";
const SERVER_VERSION = "v1beta1";

const googleParams = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format ($.xgafv)"),
  accessToken: z.string().optional().describe("OAuth access token"),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for the response"),
  callback: z.string().optional().describe("JSONP callback"),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response"),
  key: z.string().optional().describe("API key"),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user"),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks"),
  quotaUser: z.string().optional().describe("Quota identifier for the request"),
  uploadProtocol: z.string().optional().describe("Upload protocol for media"),
  uploadType: z.string().optional().describe("Legacy upload protocol for media"),
};

const operationName = z
  .string()
  .min(1)
  .describe("Operation resource name, e.g. projects/[project]/locations/[location]/operations/[id]");

const deleteOperationSchema = z
  .object({ name: operationName, ...googleParams })
  .strict();

const getOperationSchema = z
  .object({ name: operationName, ...googleParams })
  .strict();

const listOperationsSchema = z
  .object({
    name: z
      .string()
      .min(1)
      .describe("Parent operation resource name, e.g. projects/[project]/locations/[location]"),
    filter: z.string().optional().describe("The standard list filter"),
    pageSize: z.number().int().positive().optional().describe("The standard list page size"),
    pageToken: z.string().optional().describe("The standard list page token"),
    ...googleParams,
  })
  .strict();

const cancelOperationSchema = z
  .object({ name: operationName, ...googleParams })
  .strict();

const waitOperationSchema = z
  .object({
    name: operationName,
    timeout: z.string().optional().describe("Maximum duration to wait, e.g. 30s"),
    ...googleParams,
  })
  .strict();

const packageDataSchema = z
  .object({
    package: z.string().optional().describe("The package being analysed for vulnerabilities"),
    version: z.string().optional().describe("The version of the package being analysed"),
    cpeUri: z.string().optional().describe("The cpe_uri in CPE format"),
    packageType: z
      .enum(["PACKAGE_TYPE_UNSPECIFIED", "OS", "MAVEN", "GO", "GO_STDLIB", "PYPI", "NPM", "NUGET", "RUBYGEMS", "RUST", "COMPOSER"])
      .optional()
      .describe("The type of package"),
    architecture: z.string().optional().describe("The architecture of the package"),
    os: z.string().optional().describe("The OS affected by a vulnerability"),
    osVersion: z.string().optional().describe("The version of the OS"),
    licenses: z.array(z.string()).optional().describe("Licenses related to the package"),
  })
  .strict();

const analyzePackagesSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Parent resource, e.g. projects/[project]/locations/[location]"),
    resourceUri: z.string().optional().describe("Resource URI of the container image being scanned"),
    packages: z.array(packageDataSchema).optional().describe("The packages to analyze"),
    ...googleParams,
  })
  .strict();

const listVulnerabilitiesSchema = z
  .object({
    parent: z
      .string()
      .min(1)
      .describe("Parent scan resource, e.g. projects/[project]/locations/[location]/scans/[scan_id]"),
    pageSize: z.number().int().positive().optional().describe("The number of vulnerabilities to retrieve"),
    pageToken: z.string().optional().describe("The page token from a previous ListVulnerabilities call"),
    ...googleParams,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? {});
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
      name: "ondemandscanning_projects_locations_operations_delete",
      description:
        "Deletes a long-running operation. The client is no longer interested in the result; the operation is not cancelled. DELETE /v1beta1/{name}.",
      method: "DELETE",
      path: "/v1beta1/{name}",
      operationId: "ondemandscanning.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed): Promise<Empty> => {
          const { name, ...params } = parsed;
          return client.deleteOperation(name, params);
        }),
    },
    {
      name: "ondemandscanning_projects_locations_operations_get",
      description:
        "Gets the latest state of a long-running operation; poll this at intervals as recommended by the service. GET /v1beta1/{name}.",
      method: "GET",
      path: "/v1beta1/{name}",
      operationId: "ondemandscanning.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed): Promise<Operation> => {
          const { name, ...params } = parsed;
          return client.getOperation(name, params);
        }),
    },
    {
      name: "ondemandscanning_projects_locations_operations_list",
      description:
        "Lists operations that match the specified filter in the request. GET /v1beta1/{name}/operations.",
      method: "GET",
      path: "/v1beta1/{name}/operations",
      operationId: "ondemandscanning.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> => {
          const { name, ...params } = parsed;
          return client.listOperations(name, params);
        }),
    },
    {
      name: "ondemandscanning_projects_locations_operations_cancel",
      description:
        "Starts asynchronous cancellation of a long-running operation on a best-effort basis. POST /v1beta1/{name}:cancel.",
      method: "POST",
      path: "/v1beta1/{name}:cancel",
      operationId: "ondemandscanning.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed): Promise<Empty> => {
          const { name, ...params } = parsed;
          return client.cancelOperation(name, params);
        }),
    },
    {
      name: "ondemandscanning_projects_locations_operations_wait",
      description:
        "Waits until the specified long-running operation is done or reaches the given timeout, returning the latest state. POST /v1beta1/{name}:wait.",
      method: "POST",
      path: "/v1beta1/{name}:wait",
      operationId: "ondemandscanning.projects.locations.operations.wait",
      inputSchema: waitOperationSchema,
      handler: (input) =>
        run(waitOperationSchema, input, async (parsed): Promise<Operation> => {
          const { name, ...params } = parsed;
          return client.waitOperation(name, params);
        }),
    },
    {
      name: "ondemandscanning_projects_locations_scans_analyzePackages",
      description:
        "Initiates an analysis of the provided packages and returns the long-running operation. POST /v1beta1/{parent}/scans:analyzePackages.",
      method: "POST",
      path: "/v1beta1/{parent}/scans:analyzePackages",
      operationId: "ondemandscanning.projects.locations.scans.analyzePackages",
      inputSchema: analyzePackagesSchema,
      handler: (input) =>
        run(analyzePackagesSchema, input, async (parsed): Promise<Operation> => {
          const { parent, resourceUri, packages, ...params } = parsed;
          const body: AnalyzePackagesRequest = { resourceUri, packages };
          return client.analyzePackages(parent, body, params);
        }),
    },
    {
      name: "ondemandscanning_projects_locations_scans_vulnerabilities_list",
      description:
        "Lists vulnerabilities resulting from a successfully completed scan. GET /v1beta1/{parent}/vulnerabilities.",
      method: "GET",
      path: "/v1beta1/{parent}/vulnerabilities",
      operationId: "ondemandscanning.projects.locations.scans.vulnerabilities.list",
      inputSchema: listVulnerabilitiesSchema,
      handler: (input) =>
        run(listVulnerabilitiesSchema, input, async (parsed): Promise<ListVulnerabilitiesResponse> => {
          const { parent, ...params } = parsed;
          return client.listVulnerabilities(parent, params);
        }),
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
