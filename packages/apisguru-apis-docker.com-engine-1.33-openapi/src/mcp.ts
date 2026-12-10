import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  SDK_ENDPOINTS,
  type ClientOptions,
  type MethodOptions,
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

/** Semantic MCP server exposing every operation of the Docker Engine API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-docker.com-engine-1.33-openapi";
const SERVER_VERSION = "0.0.1";

/** Short human-readable summary per operation, used as the MCP tool description. */
const SUMMARIES: Record<string, string> = {
  SystemPing: "Ping the Docker daemon to check it is reachable.",
  SystemAuth: "Validate registry credentials and obtain an identity token.",
  ImageBuild: "Build an image from a tar archive containing a Dockerfile.",
  BuildPrune: "Delete the builder cache.",
  ImageCommit: "Create a new image from a container.",
  ConfigList: "List swarm configs.",
  ConfigCreate: "Create a swarm config.",
  ConfigDelete: "Delete a swarm config by id.",
  ConfigInspect: "Inspect a swarm config by id.",
  ConfigUpdate: "Update a swarm config (labels only).",
  ContainerCreate: "Create a container.",
  ContainerList: "List containers.",
  ContainerPrune: "Delete stopped containers.",
  ContainerDelete: "Remove a container by id or name.",
  ContainerArchive: "Get a tar archive of a filesystem resource in a container.",
  ContainerArchiveInfo: "Get filesystem header information about a container path.",
  PutContainerArchive: "Extract a tar archive into a container directory.",
  ContainerAttach: "Attach to a container's stdio stream.",
  ContainerAttachWebsocket: "Attach to a container over a websocket.",
  ContainerChanges: "List filesystem changes made inside a container.",
  ContainerExec: "Create an exec instance inside a running container.",
  ContainerExport: "Export a container's filesystem as a tar archive.",
  ContainerInspect: "Inspect a container by id or name.",
  ContainerKill: "Send a POSIX signal to a container.",
  ContainerLogs: "Read stdout/stderr logs from a container.",
  ContainerPause: "Pause all processes in a container.",
  ContainerRename: "Rename a container.",
  ContainerResize: "Resize a container's TTY session.",
  ContainerRestart: "Restart a container.",
  ContainerStart: "Start a container.",
  ContainerStats: "Stream resource usage statistics for a container.",
  ContainerStop: "Stop a container.",
  ContainerTop: "List processes running inside a container.",
  ContainerUnpause: "Resume a paused container.",
  ContainerUpdate: "Update a container's resource configuration.",
  ContainerWait: "Wait until a container stops and return its exit code.",
  DistributionInspect: "Get image digest and platform information from the registry.",
  SystemEvents: "Stream real-time daemon events.",
  ExecInspect: "Inspect an exec instance.",
  ExecResize: "Resize the TTY session of an exec instance.",
  ExecStart: "Start an exec instance.",
  ImageCreate: "Pull or import an image.",
  ImageGetAll: "Export several images as a tarball.",
  ImageList: "List images.",
  ImageLoad: "Import images from a tar archive.",
  ImagePrune: "Delete unused images.",
  ImageSearch: "Search Docker Hub for images.",
  ImageDelete: "Remove an image.",
  ImageGet: "Export an image as a tarball.",
  ImageHistory: "Get the history (layers) of an image.",
  ImageInspect: "Inspect an image.",
  ImagePush: "Push an image to a registry.",
  ImageTag: "Tag an image into a repository.",
  SystemInfo: "Get daemon system information.",
  NetworkList: "List networks.",
  NetworkCreate: "Create a network.",
  NetworkPrune: "Delete unused networks.",
  NetworkDelete: "Remove a network.",
  NetworkInspect: "Inspect a network.",
  NetworkConnect: "Connect a container to a network.",
  NetworkDisconnect: "Disconnect a container from a network.",
  NodeList: "List swarm nodes.",
  NodeDelete: "Delete a swarm node.",
  NodeInspect: "Inspect a swarm node.",
  NodeUpdate: "Update a swarm node.",
  PluginList: "List installed plugins.",
  PluginCreate: "Create a plugin from a rootfs and manifest tar.",
  GetPluginPrivileges: "Get the privileges a plugin requires.",
  PluginPull: "Install a plugin from a registry.",
  PluginDelete: "Remove a plugin.",
  PluginDisable: "Disable a plugin.",
  PluginEnable: "Enable a plugin.",
  PluginInspect: "Inspect a plugin.",
  PluginPush: "Push a plugin to a registry.",
  PluginSet: "Configure a plugin's environment.",
  PluginUpgrade: "Upgrade a plugin.",
  SecretList: "List swarm secrets.",
  SecretCreate: "Create a swarm secret.",
  SecretDelete: "Delete a swarm secret.",
  SecretInspect: "Inspect a swarm secret.",
  SecretUpdate: "Update a swarm secret (labels only).",
  ServiceList: "List swarm services.",
  ServiceCreate: "Create a swarm service.",
  ServiceDelete: "Delete a swarm service.",
  ServiceInspect: "Inspect a swarm service.",
  ServiceLogs: "Read logs from a swarm service.",
  ServiceUpdate: "Update a swarm service.",
  Session: "Initialize an interactive h2c session with the daemon.",
  SwarmInspect: "Inspect the swarm.",
  SwarmInit: "Initialize a new swarm.",
  SwarmJoin: "Join an existing swarm.",
  SwarmLeave: "Leave the swarm.",
  SwarmUnlock: "Unlock a locked manager.",
  SwarmUnlockkey: "Get the swarm unlock key.",
  SwarmUpdate: "Update the swarm.",
  SystemDataUsage: "Get disk usage information for containers, images and volumes.",
  TaskList: "List swarm tasks.",
  TaskInspect: "Inspect a swarm task.",
  TaskLogs: "Read logs from a swarm task.",
  SystemVersion: "Get the Docker version and API version.",
  VolumeList: "List volumes.",
  VolumeCreate: "Create a volume.",
  VolumePrune: "Delete unused volumes.",
  VolumeDelete: "Remove a volume.",
  VolumeInspect: "Inspect a volume.",
};

/** Path placeholders declared by an OpenAPI path template. */
export function pathPlaceholders(template: string): string[] {
  return [...template.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "").filter(Boolean);
}

const paramValue = z.union([z.string(), z.number(), z.boolean()]);
const paramMap = z.record(paramValue).default({});
const bodySchema = z.unknown().optional();

function buildSchema(endpoint: { path: string }): z.ZodObject<z.ZodRawShape> {
  const shape: z.ZodRawShape = {};
  for (const placeholder of pathPlaceholders(endpoint.path)) {
    shape[placeholder] = z
      .string()
      .min(1)
      .describe(`Path parameter \`${placeholder}\` (URL-encoded automatically).`);
  }
  shape.params = paramMap.describe("Query-string parameters, e.g. { all: true, limit: 10 }.");
  shape.body = bodySchema.describe("Optional JSON request body for operations that accept one.");
  shape.headers = z
    .record(z.string())
    .optional()
    .describe("Optional extra request headers, e.g. { 'X-Registry-Auth': '...' }.");
  return z.object(shape).strict();
}

function textResult(data: unknown): McpToolResult {
  const text =
    data === undefined ? "" : typeof data === "string" ? data : JSON.stringify(data);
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

function toolName(operationId: string): string {
  return operationId.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();
}

/** Collect path parameters and query parameters from validated input. */
function toQuery(
  path: string,
  input: { params: Record<string, QueryValue> } & Record<string, unknown>
): Query {
  const query: Query = {};
  for (const key of pathPlaceholders(path)) {
    const value = input[key];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      query[key] = value;
    }
  }
  for (const [key, value] of Object.entries(input.params)) {
    query[key] = value;
  }
  return query;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return SDK_ENDPOINTS.map((endpoint) => {
    const schema = buildSchema(endpoint);
    const summary = SUMMARIES[endpoint.operationId] ?? `${endpoint.method} ${endpoint.path}`;
    return {
      name: toolName(endpoint.operationId),
      description: `${summary} (${endpoint.method} ${endpoint.path}, operationId ${endpoint.operationId}).`,
      method: endpoint.method,
      path: endpoint.path,
      operationId: endpoint.operationId,
      inputSchema: schema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = schema.safeParse(input ?? {});
        if (!parsed.success) {
          return errorResult(parsed.error);
        }
        const data = parsed.data as {
          params: Record<string, QueryValue>;
          body?: unknown;
          headers?: Record<string, string>;
        } & Record<string, unknown>;
        const options: MethodOptions = {};
        if (data.body !== undefined) {
          options.body = data.body;
        }
        if (data.headers !== undefined) {
          options.headers = data.headers;
        }
        try {
          const result = await client.request({
            method: endpoint.method,
            path: endpoint.path,
            query: toQuery(endpoint.path, data),
            body: options.body,
            headers: options.headers,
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
