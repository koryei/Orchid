import { z } from "zod";
import { ApiError, DataLakeStorageClient } from "./client";
import { assertSafeInput } from "./_scratch";
import {
  FILESYSTEM_PATH,
  PATH_ITEM_PATH,
  ROOT_PATH,
  SERVER_NAME,
  SERVER_VERSION,
  filesystemCreateSchema,
  filesystemDeleteSchema,
  filesystemGetPropertiesSchema,
  filesystemListSchema,
  filesystemSetPropertiesSchema,
  pathCreateSchema,
  pathDeleteSchema,
  pathGetPropertiesSchema,
  pathLeaseSchema,
  pathListSchema,
  pathReadSchema,
  pathUpdateSchema,
  type FilesystemCreateInput,
  type FilesystemDeleteInput,
  type FilesystemGetPropertiesInput,
  type FilesystemListInput,
  type FilesystemSetPropertiesInput,
  type PathCreateInput,
  type PathDeleteInput,
  type PathGetPropertiesInput,
  type PathLeaseInput,
  type PathListInput,
  type PathReadInput,
  type PathUpdateInput,
} from "./_mcp_schemas";
import type { FilesystemList, HeadResult, PathList } from "./client";

export type { ClientOptions } from "./_mcp_schemas";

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

/** Semantic MCP server exposing every operation of Azure Data Lake Storage. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** A file read rendered as base64 text so the payload survives the MCP transport. */
export interface FileContentResult {
  readonly status: number;
  readonly headers: Readonly<Record<string, string>>;
  readonly contentBase64: string;
}

/** Matches anything shaped like a bearer credential so it never reaches a log. */
const BEARER_TOKEN = /(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi;

/** Removes credentials from a message before it is returned to a caller. */
function scrub(message: string): string {
  return message.replace(BEARER_TOKEN, "$1[redacted]");
}

function toBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}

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
      content: [{ type: "text", text: scrub(`Invalid input: ${detail.join("; ")}`) }],
      isError: true,
    };
  }
  const message = error instanceof Error ? error.message : "Unknown error";
  const status = error instanceof ApiError ? error.status : 0;
  const text = status > 0 ? `${status}: ${message}` : message;
  return { content: [{ type: "text", text: scrub(text) }], isError: true };
}

async function run<Schema extends z.ZodTypeAny, Out>(
  schema: Schema,
  input: unknown,
  execute: (parsed: z.infer<Schema>) => Promise<Out>
): Promise<McpToolResult> {
  let parsed: z.infer<Schema>;
  try {
    assertSafeInput(input, "tool input");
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
export function createMcpTools(client: DataLakeStorageClient): readonly McpTool[] {
  return [
    {
      name: "filesystem_list",
      description: `List filesystems and their properties in the account via GET ${ROOT_PATH}.`,
      method: "GET",
      path: ROOT_PATH,
      operationId: "Filesystem_List",
      inputSchema: filesystemListSchema,
      handler: (input) =>
        run(
          filesystemListSchema,
          input,
          async (parsed: FilesystemListInput): Promise<FilesystemList> =>
            client.filesystemList({ ...parsed })
        ),
    },
    {
      name: "filesystem_delete",
      description: `Mark a filesystem for deletion via DELETE ${FILESYSTEM_PATH}.`,
      method: "DELETE",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_Delete",
      inputSchema: filesystemDeleteSchema,
      handler: (input) =>
        run(filesystemDeleteSchema, input, async (parsed: FilesystemDeleteInput): Promise<void> =>
          client.filesystemDelete({ ...parsed })
        ),
    },
    {
      name: "path_list",
      description: `List filesystem paths and their properties via GET ${FILESYSTEM_PATH}.`,
      method: "GET",
      path: FILESYSTEM_PATH,
      operationId: "Path_List",
      inputSchema: pathListSchema,
      handler: (input) =>
        run(pathListSchema, input, async (parsed: PathListInput): Promise<PathList> =>
          client.pathList({ ...parsed })
        ),
    },
    {
      name: "filesystem_get_properties",
      description: `Read all system and user-defined filesystem properties via HEAD ${FILESYSTEM_PATH}.`,
      method: "HEAD",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_GetProperties",
      inputSchema: filesystemGetPropertiesSchema,
      handler: (input) =>
        run(
          filesystemGetPropertiesSchema,
          input,
          async (parsed: FilesystemGetPropertiesInput): Promise<HeadResult> =>
            client.filesystemGetProperties({ ...parsed })
        ),
    },
    {
      name: "filesystem_set_properties",
      description: `Set properties for a filesystem via PATCH ${FILESYSTEM_PATH}.`,
      method: "PATCH",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_SetProperties",
      inputSchema: filesystemSetPropertiesSchema,
      handler: (input) =>
        run(
          filesystemSetPropertiesSchema,
          input,
          async (parsed: FilesystemSetPropertiesInput): Promise<void> =>
            client.filesystemSetProperties({ ...parsed })
        ),
    },
    {
      name: "filesystem_create",
      description: `Create a filesystem rooted at the specified location via PUT ${FILESYSTEM_PATH}.`,
      method: "PUT",
      path: FILESYSTEM_PATH,
      operationId: "Filesystem_Create",
      inputSchema: filesystemCreateSchema,
      handler: (input) =>
        run(filesystemCreateSchema, input, async (parsed: FilesystemCreateInput): Promise<void> =>
          client.filesystemCreate({ ...parsed })
        ),
    },
    {
      name: "path_delete",
      description: `Delete a file or directory via DELETE ${PATH_ITEM_PATH}.`,
      method: "DELETE",
      path: PATH_ITEM_PATH,
      operationId: "Path_Delete",
      inputSchema: pathDeleteSchema,
      handler: (input) =>
        run(pathDeleteSchema, input, async (parsed: PathDeleteInput): Promise<void> =>
          client.pathDelete({ ...parsed })
        ),
    },
    {
      name: "path_read",
      description: `Read the contents of a file via GET ${PATH_ITEM_PATH}; bytes are returned base64 encoded.`,
      method: "GET",
      path: PATH_ITEM_PATH,
      operationId: "Path_Read",
      inputSchema: pathReadSchema,
      handler: (input) =>
        run(pathReadSchema, input, async (parsed: PathReadInput): Promise<FileContentResult> => {
          const result = await client.pathRead({ ...parsed });
          return {
            status: result.status,
            headers: result.headers,
            contentBase64: toBase64(result.content),
          };
        }),
    },
    {
      name: "path_get_properties",
      description: `Get properties, status or access control list of a path via HEAD ${PATH_ITEM_PATH}.`,
      method: "HEAD",
      path: PATH_ITEM_PATH,
      operationId: "Path_GetProperties",
      inputSchema: pathGetPropertiesSchema,
      handler: (input) =>
        run(
          pathGetPropertiesSchema,
          input,
          async (parsed: PathGetPropertiesInput): Promise<HeadResult> =>
            client.pathGetProperties({ ...parsed })
        ),
    },
    {
      name: "path_update",
      description: `Append data, flush data, set properties or set access control via PATCH ${PATH_ITEM_PATH}.`,
      method: "PATCH",
      path: PATH_ITEM_PATH,
      operationId: "Path_Update",
      inputSchema: pathUpdateSchema,
      handler: (input) =>
        run(pathUpdateSchema, input, async (parsed: PathUpdateInput): Promise<HeadResult> =>
          client.pathUpdate({ ...parsed })
        ),
    },
    {
      name: "path_lease",
      description: `Create and manage a lease to restrict write and delete access via POST ${PATH_ITEM_PATH}.`,
      method: "POST",
      path: PATH_ITEM_PATH,
      operationId: "Path_Lease",
      inputSchema: pathLeaseSchema,
      handler: (input) =>
        run(pathLeaseSchema, input, async (parsed: PathLeaseInput): Promise<HeadResult> =>
          client.pathLease({ ...parsed })
        ),
    },
    {
      name: "path_create",
      description: `Create or rename a file or directory via PUT ${PATH_ITEM_PATH}.`,
      method: "PUT",
      path: PATH_ITEM_PATH,
      operationId: "Path_Create",
      inputSchema: pathCreateSchema,
      handler: (input) =>
        run(pathCreateSchema, input, async (parsed: PathCreateInput): Promise<HeadResult> =>
          client.pathCreate({ ...parsed })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: DataLakeStorageClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new DataLakeStorageClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new DataLakeStorageClient());
