import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";
import { findUnsafeKey, inspectPayload, redactTokens } from "./security";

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

/** Semantic MCP server exposing every operation of the IBM Containers API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-bluemix.net-containers-3.0.0-openapi";
const SERVER_VERSION = "0.0.1";

/** Bounded, traversal-safe identifier schema for a path parameter. */
function referenceSchema(description: string, max: number): z.ZodType<string> {
  return z
    .string()
    .min(1)
    .max(max)
    .refine((value) => !/[\u0000-\u001f\u007f]/.test(value), "Control characters are not allowed")
    .refine(
      (value) => !value.includes("..") && !value.includes("\\") && !/%2e|%2f|%5c/i.test(value),
      "Path traversal sequences are not allowed"
    )
    .describe(description);
}

const containerRef = referenceSchema(
  "Name or unique ID of the container, as returned by GET /containers/json",
  256
);
const groupRef = referenceSchema(
  "Name or unique ID of the container group, as returned by GET /containers/groups",
  256
);
const imageRef = referenceSchema("Image ID or full private registry path of the image", 512);
const ipAddress = referenceSchema("Public IP address allocated to the space", 64);
const resourceName = referenceSchema("Name of a volume or file share in the space", 256);
const namespaceName = z
  .string()
  .min(4)
  .max(30)
  .regex(/^[a-z0-9][a-z0-9_]*$/)
  .describe("Registry namespace: 4-30 lowercase letters, digits or underscores");

/**
 * JSON request body schema: rejects prototype-pollution keys, oversized or
 * deeply nested payloads before the object is materialised, then accepts any
 * documented JSON object.
 */
const jsonBody = z
  .unknown()
  .superRefine((value, ctx) => {
    const unsafeKey = findUnsafeKey(value);
    if (unsafeKey !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: `Unsafe object key rejected: ${unsafeKey}` });
      return;
    }
    const issue = inspectPayload(value);
    if (issue !== null) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, message: issue });
    }
  })
  .pipe(z.object({}).passthrough())
  .describe("JSON request body as documented for this operation");

const waitSeconds = z
  .number()
  .int()
  .min(0)
  .max(600)
  .optional()
  .describe("Seconds to wait before the container action is applied");

const emptySchema = z.object({}).strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
  return { content: [{ type: "text", text: redactTokens(text) }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const issues = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: redactTokens(`Invalid input: ${issues.join("; ")}`) }], isError: true };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  return {
    content: [{ type: "text", text: redactTokens(status > 0 ? `${status}: ${message}` : message) }],
    isError: true,
  };
}

async function runTool(
  schema: z.ZodTypeAny,
  input: unknown,
  execute: (parsed: unknown) => Promise<unknown>
): Promise<McpToolResult> {
  let parsed: unknown;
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

interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly invoke: (client: OrchidClient, input: unknown) => Promise<unknown>;
}

const TOOL_DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "build_image",
    description:
      "Build a Docker image from a gzipped tar Dockerfile context and push it to the private registry (POST /build).",
    method: "POST",
    path: "/build",
    operationId: "buildImage",
    inputSchema: z
      .object({
        t: z.string().min(1).max(512).describe("Target tag: registry.ng.bluemix.net/<namespace>/<image>:<tag>"),
        body: z.string().min(1).describe("Gzipped tar archive containing a Dockerfile at its root"),
        q: z.boolean().optional().describe("Show verbose build output"),
        nocache: z.boolean().optional().describe("Do not use the build cache"),
        pull: z.boolean().optional().describe("Always pull a newer base image"),
      })
      .strict(),
    invoke: (client, input) => {
      const params = input as { t: string; body: string; q?: boolean; nocache?: boolean; pull?: boolean };
      return client.buildImage({
        t: params.t,
        body: params.body,
        q: params.q,
        nocache: params.nocache,
        pull: params.pull,
      });
    },
  },
  {
    name: "create_container",
    description: "Create and start a single container from an image in the private registry (POST /containers/create).",
    method: "POST",
    path: "/containers/create",
    operationId: "createContainer",
    inputSchema: z
      .object({
        body: jsonBody,
        name: z.string().min(1).max(128).optional().describe("Name of the container, must start with a letter"),
      })
      .strict(),
    invoke: (client, input) => {
      const params = input as { body: Record<string, unknown>; name?: string };
      return client.createContainer({ body: params.body, name: params.name });
    },
  },
  {
    name: "list_floating_ips",
    description: "List public IP addresses allocated to the space (GET /containers/floating-ips).",
    method: "GET",
    path: "/containers/floating-ips",
    operationId: "listFloatingIps",
    inputSchema: z
      .object({ all: z.boolean().optional().describe("Include IP addresses already bound to containers") })
      .strict(),
    invoke: (client, input) => client.listFloatingIps({ all: (input as { all?: boolean }).all }),
  },
  {
    name: "request_floating_ip",
    description: "Request a new public IP address for the space (POST /containers/floating-ips/request).",
    method: "POST",
    path: "/containers/floating-ips/request",
    operationId: "requestFloatingIp",
    inputSchema: emptySchema,
    invoke: (client) => client.requestFloatingIp(),
  },
  {
    name: "release_floating_ip",
    description: "Release a public IP address from the space (POST /containers/floating-ips/{ip}/release).",
    method: "POST",
    path: "/containers/floating-ips/{ip}/release",
    operationId: "releaseFloatingIp",
    inputSchema: z.object({ ip: ipAddress }).strict(),
    invoke: (client, input) => client.releaseFloatingIp({ ip: (input as { ip: string }).ip }),
  },
  {
    name: "list_container_groups",
    description: "List all container groups in the space (GET /containers/groups).",
    method: "GET",
    path: "/containers/groups",
    operationId: "listContainerGroups",
    inputSchema: emptySchema,
    invoke: (client) => client.listContainerGroups(),
  },
  {
    name: "create_container_group",
    description: "Create and start a container group (POST /containers/groups).",
    method: "POST",
    path: "/containers/groups",
    operationId: "createContainerGroup",
    inputSchema: z.object({ body: jsonBody }).strict(),
    invoke: (client, input) => client.createContainerGroup({ body: (input as { body: Record<string, unknown> }).body }),
  },
  {
    name: "delete_container_group",
    description:
      "Stop and delete all container instances in a container group (DELETE /containers/groups/{name_or_id}).",
    method: "DELETE",
    path: "/containers/groups/{name_or_id}",
    operationId: "deleteContainerGroup",
    inputSchema: z
      .object({
        name_or_id: groupRef,
        force: z.string().max(8).optional().describe("Force deletion of running instances (true/false)"),
      })
      .strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; force?: string };
      return client.deleteContainerGroup({ name_or_id: params.name_or_id, force: params.force });
    },
  },
  {
    name: "get_container_group",
    description: "Inspect a container group by name or ID (GET /containers/groups/{name_or_id}).",
    method: "GET",
    path: "/containers/groups/{name_or_id}",
    operationId: "getContainerGroup",
    inputSchema: z.object({ name_or_id: groupRef }).strict(),
    invoke: (client, input) => client.getContainerGroup({ name_or_id: (input as { name_or_id: string }).name_or_id }),
  },
  {
    name: "update_container_group",
    description:
      "Update instances, autorecovery or environment of a container group (PATCH /containers/groups/{name_or_id}).",
    method: "PATCH",
    path: "/containers/groups/{name_or_id}",
    operationId: "updateContainerGroup",
    inputSchema: z.object({ name_or_id: groupRef, body: jsonBody }).strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; body: Record<string, unknown> };
      return client.updateContainerGroup({ name_or_id: params.name_or_id, body: params.body });
    },
  },
  {
    name: "map_container_group_route",
    description: "Map a public route to a container group (POST /containers/groups/{name_or_id}/maproute).",
    method: "POST",
    path: "/containers/groups/{name_or_id}/maproute",
    operationId: "mapContainerGroupRoute",
    inputSchema: z.object({ name_or_id: groupRef, body: jsonBody }).strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; body: Record<string, unknown> };
      return client.mapContainerGroupRoute({ name_or_id: params.name_or_id, body: params.body });
    },
  },
  {
    name: "unmap_container_group_route",
    description: "Unmap a public route from a container group (POST /containers/groups/{name_or_id}/unmaproute).",
    method: "POST",
    path: "/containers/groups/{name_or_id}/unmaproute",
    operationId: "unmapContainerGroupRoute",
    inputSchema: z.object({ name_or_id: groupRef, body: jsonBody }).strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; body: Record<string, unknown> };
      return client.unmapContainerGroupRoute({ name_or_id: params.name_or_id, body: params.body });
    },
  },
  {
    name: "list_containers",
    description: "List single containers in the space (GET /containers/json).",
    method: "GET",
    path: "/containers/json",
    operationId: "listContainers",
    inputSchema: z
      .object({
        all: z.string().max(8).optional().describe("Set to true to list containers in any state"),
        filters: z.string().max(1024).optional().describe("Filter by environment variable key or value"),
      })
      .strict(),
    invoke: (client, input) => {
      const params = input as { all?: string; filters?: string };
      return client.listContainers({ all: params.all, filters: params.filters });
    },
  },
  {
    name: "list_messages",
    description: "List IBM Containers system messages for the user (GET /containers/messages).",
    method: "GET",
    path: "/containers/messages",
    operationId: "listMessages",
    inputSchema: emptySchema,
    invoke: (client) => client.listMessages(),
  },
  {
    name: "get_quota",
    description: "Retrieve the quota assigned to the organization and space (GET /containers/quota).",
    method: "GET",
    path: "/containers/quota",
    operationId: "getQuota",
    inputSchema: emptySchema,
    invoke: (client) => client.getQuota(),
  },
  {
    name: "update_quota",
    description: "Update the quota allocated to the space (PUT /containers/quota).",
    method: "PUT",
    path: "/containers/quota",
    operationId: "updateQuota",
    inputSchema: z.object({ body: jsonBody }).strict(),
    invoke: (client, input) => client.updateQuota({ body: (input as { body: Record<string, unknown> }).body }),
  },
  {
    name: "get_usage",
    description: "List container sizes plus quota limit and usage for the space (GET /containers/usage).",
    method: "GET",
    path: "/containers/usage",
    operationId: "getUsage",
    inputSchema: emptySchema,
    invoke: (client) => client.getUsage(),
  },
  {
    name: "get_version",
    description: "List the latest API and microservice versions (GET /containers/version).",
    method: "GET",
    path: "/containers/version",
    operationId: "getVersion",
    inputSchema: emptySchema,
    invoke: (client) => client.getVersion(),
  },
  {
    name: "get_container_status",
    description: "Return the current state of a container (GET /containers/{id}/status).",
    method: "GET",
    path: "/containers/{id}/status",
    operationId: "getContainerStatus",
    inputSchema: z.object({ id: referenceSchema("Unique container identifier", 256) }).strict(),
    invoke: (client, input) => client.getContainerStatus({ id: (input as { id: string }).id }),
  },
  {
    name: "delete_container",
    description: "Remove a single container by name or ID (DELETE /containers/{name_or_id}).",
    method: "DELETE",
    path: "/containers/{name_or_id}",
    operationId: "deleteContainer",
    inputSchema: z
      .object({
        name_or_id: containerRef,
        force: z.boolean().optional().describe("Delete the container regardless of its state"),
      })
      .strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; force?: boolean };
      return client.deleteContainer({ name_or_id: params.name_or_id, force: params.force });
    },
  },
  {
    name: "bind_floating_ip",
    description: "Bind a public IP address to a single container (POST /containers/{name_or_id}/floating-ips/{ip}/bind).",
    method: "POST",
    path: "/containers/{name_or_id}/floating-ips/{ip}/bind",
    operationId: "bindFloatingIp",
    inputSchema: z.object({ name_or_id: containerRef, ip: ipAddress }).strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; ip: string };
      return client.bindFloatingIp({ name_or_id: params.name_or_id, ip: params.ip });
    },
  },
  {
    name: "unbind_floating_ip",
    description: "Unbind a public IP address from a container (POST /containers/{name_or_id}/floating-ips/{ip}/unbind).",
    method: "POST",
    path: "/containers/{name_or_id}/floating-ips/{ip}/unbind",
    operationId: "unbindFloatingIp",
    inputSchema: z.object({ name_or_id: containerRef, ip: ipAddress }).strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; ip: string };
      return client.unbindFloatingIp({ name_or_id: params.name_or_id, ip: params.ip });
    },
  },
  {
    name: "inspect_container",
    description: "Retrieve detailed information about a single container (GET /containers/{name_or_id}/json).",
    method: "GET",
    path: "/containers/{name_or_id}/json",
    operationId: "inspectContainer",
    inputSchema: z.object({ name_or_id: containerRef }).strict(),
    invoke: (client, input) => client.inspectContainer({ name_or_id: (input as { name_or_id: string }).name_or_id }),
  },
  {
    name: "pause_container",
    description: "Pause all processes of a running container (POST /containers/{name_or_id}/pause).",
    method: "POST",
    path: "/containers/{name_or_id}/pause",
    operationId: "pauseContainer",
    inputSchema: z.object({ name_or_id: containerRef }).strict(),
    invoke: (client, input) => client.pauseContainer({ name_or_id: (input as { name_or_id: string }).name_or_id }),
  },
  {
    name: "rename_container",
    description: "Change the name of an existing container (POST /containers/{name_or_id}/rename).",
    method: "POST",
    path: "/containers/{name_or_id}/rename",
    operationId: "renameContainer",
    inputSchema: z
      .object({
        name_or_id: containerRef,
        name: z.string().min(1).max(128).describe("New container name, must start with a letter"),
      })
      .strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; name: string };
      return client.renameContainer({ name_or_id: params.name_or_id, name: params.name });
    },
  },
  {
    name: "restart_container",
    description: "Restart a container (POST /containers/{name_or_id}/restart).",
    method: "POST",
    path: "/containers/{name_or_id}/restart",
    operationId: "restartContainer",
    inputSchema: z.object({ name_or_id: containerRef, t: waitSeconds }).strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; t?: number };
      return client.restartContainer({ name_or_id: params.name_or_id, t: params.t });
    },
  },
  {
    name: "start_container",
    description: "Start a container (POST /containers/{name_or_id}/start).",
    method: "POST",
    path: "/containers/{name_or_id}/start",
    operationId: "startContainer",
    inputSchema: z.object({ name_or_id: containerRef }).strict(),
    invoke: (client, input) => client.startContainer({ name_or_id: (input as { name_or_id: string }).name_or_id }),
  },
  {
    name: "stop_container",
    description: "Stop a container (POST /containers/{name_or_id}/stop).",
    method: "POST",
    path: "/containers/{name_or_id}/stop",
    operationId: "stopContainer",
    inputSchema: z.object({ name_or_id: containerRef, t: waitSeconds }).strict(),
    invoke: (client, input) => {
      const params = input as { name_or_id: string; t?: number };
      return client.stopContainer({ name_or_id: params.name_or_id, t: params.t });
    },
  },
  {
    name: "unpause_container",
    description: "Unpause all processes of a container (POST /containers/{name_or_id}/unpause).",
    method: "POST",
    path: "/containers/{name_or_id}/unpause",
    operationId: "unpauseContainer",
    inputSchema: z.object({ name_or_id: containerRef }).strict(),
    invoke: (client, input) => client.unpauseContainer({ name_or_id: (input as { name_or_id: string }).name_or_id }),
  },
  {
    name: "list_images",
    description: "List all Docker images in the private registry (GET /images/json).",
    method: "GET",
    path: "/images/json",
    operationId: "listImages",
    inputSchema: emptySchema,
    invoke: (client) => client.listImages(),
  },
  {
    name: "delete_image",
    description: "Remove a Docker image from the private registry (DELETE /images/{id}).",
    method: "DELETE",
    path: "/images/{id}",
    operationId: "deleteImage",
    inputSchema: z.object({ id: referenceSchema("Unique identifier of the Docker image", 256) }).strict(),
    invoke: (client, input) => client.deleteImage({ id: (input as { id: string }).id }),
  },
  {
    name: "inspect_image",
    description: "Inspect a Docker image stored in the private registry (GET /images/{name_or_id}/json).",
    method: "GET",
    path: "/images/{name_or_id}/json",
    operationId: "inspectImage",
    inputSchema: z.object({ name_or_id: imageRef }).strict(),
    invoke: (client, input) => client.inspectImage({ name_or_id: (input as { name_or_id: string }).name_or_id }),
  },
  {
    name: "get_namespace",
    description: "Retrieve the registry namespace of the organization (GET /registry/namespaces).",
    method: "GET",
    path: "/registry/namespaces",
    operationId: "getNamespace",
    inputSchema: emptySchema,
    invoke: (client) => client.getNamespace(),
  },
  {
    name: "check_namespace",
    description: "Check whether a registry namespace is available in Bluemix (GET /registry/namespaces/{namespace}).",
    method: "GET",
    path: "/registry/namespaces/{namespace}",
    operationId: "checkNamespace",
    inputSchema: z.object({ namespace: namespaceName }).strict(),
    invoke: (client, input) => client.checkNamespace({ namespace: (input as { namespace: string }).namespace }),
  },
  {
    name: "set_namespace",
    description: "Set the registry namespace for the organization (PUT /registry/namespaces/{namespace}).",
    method: "PUT",
    path: "/registry/namespaces/{namespace}",
    operationId: "setNamespace",
    inputSchema: z.object({ namespace: namespaceName }).strict(),
    invoke: (client, input) => client.setNamespace({ namespace: (input as { namespace: string }).namespace }),
  },
  {
    name: "get_tls_key",
    description: "Retrieve the TLS certificate used by the CLI (GET /tlskey).",
    method: "GET",
    path: "/tlskey",
    operationId: "getTlsKey",
    inputSchema: emptySchema,
    invoke: (client) => client.getTlsKey(),
  },
  {
    name: "refresh_tls_key",
    description: "Generate and update the user TLS certificate (PUT /tlskey/refresh).",
    method: "PUT",
    path: "/tlskey/refresh",
    operationId: "refreshTlsKey",
    inputSchema: emptySchema,
    invoke: (client) => client.refreshTlsKey(),
  },
  {
    name: "create_volume",
    description: "Create a volume in the space (POST /volumes/create).",
    method: "POST",
    path: "/volumes/create",
    operationId: "createVolume",
    inputSchema: z
      .object({
        name: referenceSchema("Unique volume name in the space", 256),
        fsName: referenceSchema("File share hosting the volume", 256).optional(),
      })
      .strict(),
    invoke: (client, input) => {
      const params = input as { name: string; fsName?: string };
      return client.createVolume({ name: params.name, fsName: params.fsName });
    },
  },
  {
    name: "create_file_share",
    description: "Create a file share in the space (POST /volumes/fs/create).",
    method: "POST",
    path: "/volumes/fs/create",
    operationId: "createFileShare",
    inputSchema: z.object({ body: jsonBody }).strict(),
    invoke: (client, input) => client.createFileShare({ body: (input as { body: Record<string, unknown> }).body }),
  },
  {
    name: "list_file_share_flavors",
    description: "List available file share sizes in gigabyte (GET /volumes/fs/flavors/json).",
    method: "GET",
    path: "/volumes/fs/flavors/json",
    operationId: "listFileShareFlavors",
    inputSchema: emptySchema,
    invoke: (client) => client.listFileShareFlavors(),
  },
  {
    name: "list_file_shares",
    description: "List all file shares in the space (GET /volumes/fs/json).",
    method: "GET",
    path: "/volumes/fs/json",
    operationId: "listFileShares",
    inputSchema: emptySchema,
    invoke: (client) => client.listFileShares(),
  },
  {
    name: "delete_file_share",
    description: "Delete a file share from the space (DELETE /volumes/fs/{name}).",
    method: "DELETE",
    path: "/volumes/fs/{name}",
    operationId: "deleteFileShare",
    inputSchema: z.object({ name: resourceName }).strict(),
    invoke: (client, input) => client.deleteFileShare({ name: (input as { name: string }).name }),
  },
  {
    name: "inspect_file_share",
    description: "Retrieve detailed information about a file share (GET /volumes/fs/{name}/json).",
    method: "GET",
    path: "/volumes/fs/{name}/json",
    operationId: "inspectFileShare",
    inputSchema: z.object({ name: resourceName }).strict(),
    invoke: (client, input) => client.inspectFileShare({ name: (input as { name: string }).name }),
  },
  {
    name: "list_volumes",
    description: "List all volumes available in the space (GET /volumes/json).",
    method: "GET",
    path: "/volumes/json",
    operationId: "listVolumes",
    inputSchema: emptySchema,
    invoke: (client) => client.listVolumes(),
  },
  {
    name: "delete_volume",
    description: "Delete a volume by name (DELETE /volumes/{name}).",
    method: "DELETE",
    path: "/volumes/{name}",
    operationId: "deleteVolume",
    inputSchema: z.object({ name: resourceName }).strict(),
    invoke: (client, input) => client.deleteVolume({ name: (input as { name: string }).name }),
  },
  {
    name: "share_volume",
    description: "Provision or unprovision a volume for another space (POST /volumes/{name}).",
    method: "POST",
    path: "/volumes/{name}",
    operationId: "shareVolume",
    inputSchema: z.object({ name: resourceName, body: jsonBody }).strict(),
    invoke: (client, input) => {
      const params = input as { name: string; body: Record<string, unknown> };
      return client.shareVolume({ name: params.name, body: params.body });
    },
  },
  {
    name: "inspect_volume",
    description: "Retrieve detailed information about a volume (GET /volumes/{name}/json).",
    method: "GET",
    path: "/volumes/{name}/json",
    operationId: "inspectVolume",
    inputSchema: z.object({ name: resourceName }).strict(),
    invoke: (client, input) => client.inspectVolume({ name: (input as { name: string }).name }),
  },
];

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return TOOL_DEFINITIONS.map(
    (definition): McpTool => ({
      name: definition.name,
      description: definition.description,
      method: definition.method,
      path: definition.path,
      operationId: definition.operationId,
      inputSchema: definition.inputSchema,
      handler: (input) => runTool(definition.inputSchema, input, (parsed) => definition.invoke(client, parsed)),
    })
  );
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
        return { content: [{ type: "text", text: `Unknown tool: ${redactTokens(name)}` }], isError: true };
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
