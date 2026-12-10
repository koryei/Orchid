import { z } from "zod";
import {
  ApiError,
  OnDemandScanningClient,
  type ClientOptions,
  type ListOperationsResponse,
  type ListVulnerabilitiesResponseV1,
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

const SERVER_NAME = "apisguru-apis-googleapis.com-ondemandscanning-v1-openapi";
const SERVER_VERSION = "v1";

/** A Google API resource name such as `projects/p/locations/l/operations/o`. */
const resourceName = (label: string, example: string): z.ZodString =>
  z
    .string()
    .min(1)
    .max(1024)
    .regex(/^[A-Za-z0-9][A-Za-z0-9._:/-]*$/, `${label} must be a Google API resource name`)
    .describe(`${label} (example: ${example})`);

/**
 * `parent` is a location or scan resource: `projects/p/locations/l`
 * or `projects/p/locations/l/scans/s`.
 */
const parentName = (example: string): z.ZodString => resourceName("parent", example);

const commonQueryShape = {
  dollarXgafv: z.enum(["1", "2"]).optional().describe("V1 error format."),
  accessToken: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include."),
  key: z.string().optional().describe("API key."),
  oauthToken: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Return the response with indentation."),
  quotaUser: z.string().max(40).optional().describe("Quota identifier, up to 40 characters."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
  uploadProtocol: z.string().optional().describe("Upload protocol for media."),
};

const deleteOperationSchema = z
  .object({
    name: resourceName("name", "projects/p/locations/l/operations/o"),
    ...commonQueryShape,
  })
  .strict();

const getOperationSchema = deleteOperationSchema;

const listOperationsSchema = z
  .object({
    name: resourceName("name", "projects/p/locations/l"),
    filter: z.string().optional().describe("The standard list filter."),
    pageSize: z.number().int().min(0).optional().describe("The standard list page size."),
    pageToken: z.string().optional().describe("The standard list page token."),
    ...commonQueryShape,
  })
  .strict();

const cancelOperationSchema = z
  .object({
    name: resourceName("name", "projects/p/locations/l/operations/o"),
    body: z.record(z.unknown()).optional().describe("CancelOperationRequest body."),
    ...commonQueryShape,
  })
  .strict();

const waitOperationSchema = z
  .object({
    name: resourceName("name", "projects/p/locations/l/operations/o"),
    timeout: z
      .string()
      .optional()
      .describe("Maximum duration to wait before timing out (for example 30s)."),
    body: z.record(z.unknown()).optional().describe("WaitOperationRequest body."),
    ...commonQueryShape,
  })
  .strict();

const packageVersionSchema = z
  .object({
    name: z.string().optional(),
    version: z.string().optional(),
    licenses: z.array(z.string()).optional(),
  })
  .strict()
  .describe("A source or binary package version.");

const packageDataSchema = z
  .object({
    package: z.string().optional().describe("The package being analysed."),
    version: z.string().optional().describe("The package version."),
    cpeUri: z.string().optional().describe("The CPE URI in which the vulnerability may manifest."),
    packageType: z.string().optional().describe("os, maven, go and so on."),
    os: z.string().optional().describe("The OS affected by a vulnerability."),
    osVersion: z.string().optional().describe("The version of the OS."),
    architecture: z.string().optional().describe("The architecture of the package."),
    licenses: z.array(z.string()).optional().describe("Licenses related to the package."),
    hashDigest: z.string().optional().describe("SHA512 digest of the jar file, for Maven packages."),
    patchedCve: z.array(z.string()).optional().describe("CVEs the package is no longer vulnerable to."),
    unused: z.string().optional(),
    sourceVersion: packageVersionSchema.optional(),
    binaryVersion: packageVersionSchema.optional(),
  })
  .strict();

const analyzePackagesSchema = z
  .object({
    parent: parentName("projects/p/locations/europe-west1"),
    body: z
      .object({
        packages: z.array(packageDataSchema).optional().describe("The packages to analyze."),
        resourceUri: z
          .string()
          .optional()
          .describe("The resource URI of the container image being scanned."),
        includeOsvData: z.boolean().optional().describe("Deprecated OSV flag kept for compatibility."),
      })
      .strict()
      .describe("AnalyzePackagesRequestV1 body."),
    ...commonQueryShape,
  })
  .strict();

const listVulnerabilitiesSchema = z
  .object({
    parent: parentName("projects/p/locations/europe-west1/scans/scan-id"),
    pageSize: z.number().int().min(0).optional().describe("The number of vulnerabilities to retrieve."),
    pageToken: z.string().optional().describe("Page token from a previous call."),
    ...commonQueryShape,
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
export function createMcpTools(client: OnDemandScanningClient): readonly McpTool[] {
  return [
    {
      name: "delete_operation",
      description:
        "Delete a long-running operation, signalling the client is no longer interested in its result (DELETE /v1/{name}).",
      method: "DELETE",
      path: "/v1/{name}",
      operationId: "ondemandscanning.projects.locations.operations.delete",
      inputSchema: deleteOperationSchema,
      handler: (input) =>
        run(deleteOperationSchema, input, async (parsed) =>
          client.deleteOperation(
            parsed.name,
            {
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadType: parsed.uploadType,
              uploadProtocol: parsed.uploadProtocol,
            }
          )
        ),
    },
    {
      name: "get_operation",
      description:
        "Get the latest state of a long-running operation, polling the result at recommended intervals (GET /v1/{name}).",
      method: "GET",
      path: "/v1/{name}",
      operationId: "ondemandscanning.projects.locations.operations.get",
      inputSchema: getOperationSchema,
      handler: (input) =>
        run(getOperationSchema, input, async (parsed): Promise<Operation> =>
          client.getOperation(parsed.name, {
            dollarXgafv: parsed.dollarXgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            uploadType: parsed.uploadType,
            uploadProtocol: parsed.uploadProtocol,
          })
        ),
    },
    {
      name: "list_operations",
      description:
        "List operations matching a filter under a location (GET /v1/{name}/operations), with page size and page token.",
      method: "GET",
      path: "/v1/{name}/operations",
      operationId: "ondemandscanning.projects.locations.operations.list",
      inputSchema: listOperationsSchema,
      handler: (input) =>
        run(listOperationsSchema, input, async (parsed): Promise<ListOperationsResponse> =>
          client.listOperations(parsed.name, {
            filter: parsed.filter,
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            dollarXgafv: parsed.dollarXgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            uploadType: parsed.uploadType,
            uploadProtocol: parsed.uploadProtocol,
          })
        ),
    },
    {
      name: "cancel_operation",
      description:
        "Start asynchronous cancellation of a long-running operation; the operation is marked CANCELLED rather than deleted (POST /v1/{name}:cancel).",
      method: "POST",
      path: "/v1/{name}:cancel",
      operationId: "ondemandscanning.projects.locations.operations.cancel",
      inputSchema: cancelOperationSchema,
      handler: (input) =>
        run(cancelOperationSchema, input, async (parsed) =>
          client.cancelOperation(
            parsed.name,
            parsed.body,
            {
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadType: parsed.uploadType,
              uploadProtocol: parsed.uploadProtocol,
            }
          )
        ),
    },
    {
      name: "wait_operation",
      description:
        "Wait until an operation is done or the timeout is reached, returning the latest state (POST /v1/{name}:wait).",
      method: "POST",
      path: "/v1/{name}:wait",
      operationId: "ondemandscanning.projects.locations.operations.wait",
      inputSchema: waitOperationSchema,
      handler: (input) =>
        run(waitOperationSchema, input, async (parsed): Promise<Operation> =>
          client.waitOperation(
            parsed.name,
            {
              timeout: parsed.timeout,
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadType: parsed.uploadType,
              uploadProtocol: parsed.uploadProtocol,
            },
            parsed.body
          )
        ),
    },
    {
      name: "analyze_packages",
      description:
        "Initiate an analysis of container packages in a location, returning a long-running operation (POST /v1/{parent}/scans:analyzePackages).",
      method: "POST",
      path: "/v1/{parent}/scans:analyzePackages",
      operationId: "ondemandscanning.projects.locations.scans.analyzePackages",
      inputSchema: analyzePackagesSchema,
      handler: (input) =>
        run(analyzePackagesSchema, input, async (parsed): Promise<Operation> =>
          client.analyzePackages(
            parsed.parent,
            {
              packages: parsed.body.packages,
              resourceUri: parsed.body.resourceUri,
              includeOsvData: parsed.body.includeOsvData,
            },
            {
              dollarXgafv: parsed.dollarXgafv,
              accessToken: parsed.accessToken,
              alt: parsed.alt,
              callback: parsed.callback,
              fields: parsed.fields,
              key: parsed.key,
              oauthToken: parsed.oauthToken,
              prettyPrint: parsed.prettyPrint,
              quotaUser: parsed.quotaUser,
              uploadType: parsed.uploadType,
              uploadProtocol: parsed.uploadProtocol,
            }
          )
        ),
    },
    {
      name: "list_vulnerabilities",
      description:
        "List vulnerabilities resulting from a successfully completed scan (GET /v1/{parent}/vulnerabilities).",
      method: "GET",
      path: "/v1/{parent}/vulnerabilities",
      operationId: "ondemandscanning.projects.locations.scans.vulnerabilities.list",
      inputSchema: listVulnerabilitiesSchema,
      handler: (input) =>
        run(listVulnerabilitiesSchema, input, async (parsed): Promise<ListVulnerabilitiesResponseV1> =>
          client.listVulnerabilities(parsed.parent, {
            pageSize: parsed.pageSize,
            pageToken: parsed.pageToken,
            dollarXgafv: parsed.dollarXgafv,
            accessToken: parsed.accessToken,
            alt: parsed.alt,
            callback: parsed.callback,
            fields: parsed.fields,
            key: parsed.key,
            oauthToken: parsed.oauthToken,
            prettyPrint: parsed.prettyPrint,
            quotaUser: parsed.quotaUser,
            uploadType: parsed.uploadType,
            uploadProtocol: parsed.uploadProtocol,
          })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OnDemandScanningClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new OnDemandScanningClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new OnDemandScanningClient());

export type { ClientOptions };
