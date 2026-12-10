import { z } from "zod";
import {
  FILE_CONTAINER_PATH,
  FILE_CONTAINERS_PATH,
  ApiError,
  OrchidClient,
  type ClientOptions,
  type FileContainer,
  type FileContainersList,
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

/** Semantic MCP server exposing every operation of the file container provider. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-azsadmin-filecontainer-2019-01-01-swagger";
const SERVER_VERSION = "0.0.1";

const subscriptionIdSchema = z
  .string()
  .min(1)
  .describe("Subscription credentials that uniquely identify the Azure subscription");

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("Client API version, defaults to 2019-01-01");

const fileContainerIdSchema = z
  .string()
  .min(1)
  .describe("The file container identifier, for example Microsoft.NullProvider.1.1");

const postCopyActionSchema = z
  .enum(["None", "Unzip"])
  .describe("Specifies the file post copy action");

const fileContainersListSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const fileContainerGetSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    fileContainerId: fileContainerIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

const fileContainerCreateSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    fileContainerId: fileContainerIdSchema,
    postCopyAction: postCopyActionSchema.optional(),
    sourceUri: z.string().min(1).optional().describe("Specifies the remote file location"),
    apiVersion: apiVersionSchema,
  })
  .strict();

const fileContainerDeleteSchema = z
  .object({
    subscriptionId: subscriptionIdSchema,
    fileContainerId: fileContainerIdSchema,
    apiVersion: apiVersionSchema,
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  let text: string;
  if (data === undefined) {
    text = "null";
  } else if (typeof data === "string") {
    text = data;
  } else {
    text = JSON.stringify(data);
  }
  return { content: [{ type: "text", text }] };
}

function errorResult(error: unknown): McpToolResult {
  if (error instanceof z.ZodError) {
    const detail = error.issues.map(
      (issue) => `${issue.path.join(".") || "input"}: ${issue.message}`
    );
    return {
      content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }],
      isError: true,
    };
  }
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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(parsed.error);
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "file_containers_list",
      description:
        "Returns an array of file containers for a subscription " + `from GET ${FILE_CONTAINERS_PATH}.`,
      method: "GET",
      path: FILE_CONTAINERS_PATH,
      operationId: "FileContainers_List",
      inputSchema: fileContainersListSchema,
      handler: (input) =>
        run(fileContainersListSchema, input, (parsed): Promise<FileContainersList> =>
          client.fileContainersList({
            subscriptionId: parsed.subscriptionId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "file_containers_get",
      description:
        "Retrieves the specific file container details " + `from GET ${FILE_CONTAINER_PATH}.`,
      method: "GET",
      path: FILE_CONTAINER_PATH,
      operationId: "FileContainers_Get",
      inputSchema: fileContainerGetSchema,
      handler: (input) =>
        run(fileContainerGetSchema, input, (parsed): Promise<FileContainer> =>
          client.fileContainersGet({
            subscriptionId: parsed.subscriptionId,
            fileContainerId: parsed.fileContainerId,
            apiVersion: parsed.apiVersion,
          })
        ),
    },
    {
      name: "file_containers_create",
      description: "Creates a new file container " + `via PUT ${FILE_CONTAINER_PATH}.`,
      method: "PUT",
      path: FILE_CONTAINER_PATH,
      operationId: "FileContainers_Create",
      inputSchema: fileContainerCreateSchema,
      handler: (input) =>
        run(fileContainerCreateSchema, input, (parsed): Promise<FileContainer> =>
          client.fileContainersCreate({
            subscriptionId: parsed.subscriptionId,
            fileContainerId: parsed.fileContainerId,
            apiVersion: parsed.apiVersion,
            body: {
              postCopyAction: parsed.postCopyAction,
              sourceUri: parsed.sourceUri,
            },
          })
        ),
    },
    {
      name: "file_containers_delete",
      description: "Deletes an existing file container " + `via DELETE ${FILE_CONTAINER_PATH}.`,
      method: "DELETE",
      path: FILE_CONTAINER_PATH,
      operationId: "FileContainers_Delete",
      inputSchema: fileContainerDeleteSchema,
      handler: (input) =>
        run(fileContainerDeleteSchema, input, async (parsed): Promise<undefined> => {
          await client.fileContainersDelete({
            subscriptionId: parsed.subscriptionId,
            fileContainerId: parsed.fileContainerId,
            apiVersion: parsed.apiVersion,
          });
          return undefined;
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
