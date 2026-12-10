import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type HeadResult,
  type KeyListResult,
  type KeyValue,
  type KeyValueListResult,
  type LabelListResult,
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

/** Semantic MCP server exposing every operation of Azure App Configuration. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-appconfiguration-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const KEYS_PATH = "/keys";
const KV_PATH = "/kv";
const KV_ITEM_PATH = "/kv/{key}";
const LABELS_PATH = "/labels";
const LOCK_PATH = "/locks/{key}";
const REVISIONS_PATH = "/revisions";

const KV_SELECT_FIELDS = [
  "key",
  "label",
  "content_type",
  "value",
  "last_modified",
  "tags",
  "locked",
  "etag",
] as const;

const apiVersionSchema = z
  .string()
  .min(1)
  .optional()
  .describe("The API version to be used with the HTTP request, e.g. 1.0");

const syncTokenSchema = z
  .string()
  .optional()
  .describe("Used to guarantee real-time consistency between requests (Sync-Token header)");

const acceptDatetimeSchema = z
  .string()
  .optional()
  .describe("Requests the server to respond with the state of the resource at the specified time");

const afterSchema = z
  .string()
  .optional()
  .describe("Instructs the server to return elements that appear after the element referred to by the token");

const kvSelectSchema = z
  .array(z.enum(KV_SELECT_FIELDS))
  .optional()
  .describe("Used to select what fields are present in the returned resource(s)");

const labelSelectSchema = z
  .array(z.enum(["name"]))
  .optional()
  .describe("Used to select what fields are present in the returned resource(s)");

const keyPathSchema = z.string().min(1).describe("The key of the key-value");

const labelSchema = z.string().optional().describe("The label of the key-value");

const ifMatchSchema = z
  .string()
  .optional()
  .describe("Used to perform an operation only if the targeted resource's etag matches the value provided");

const ifNoneMatchSchema = z
  .string()
  .optional()
  .describe(
    "Used to perform an operation only if the targeted resource's etag does not match the value provided"
  );

const commonShape = {
  apiVersion: apiVersionSchema,
  syncToken: syncTokenSchema,
};

const keysSchema = z
  .object({
    name: z.string().optional().describe("A filter for the name of the returned keys"),
    after: afterSchema,
    acceptDatetime: acceptDatetimeSchema,
    ...commonShape,
  })
  .strict();

const keyValuesSchema = z
  .object({
    key: z.string().optional().describe("A filter used to match keys"),
    label: z.string().optional().describe("A filter used to match labels"),
    after: afterSchema,
    acceptDatetime: acceptDatetimeSchema,
    select: kvSelectSchema,
    ...commonShape,
  })
  .strict();

const keyValueItemSchema = z
  .object({
    key: keyPathSchema,
    label: labelSchema,
    acceptDatetime: acceptDatetimeSchema,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    select: kvSelectSchema,
    ...commonShape,
  })
  .strict();

const putKeyValueSchema = z
  .object({
    key: keyPathSchema,
    label: labelSchema,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    body: z
      .object({
        key: z.string().optional(),
        label: z.string().optional(),
        value: z.string().optional(),
        content_type: z.string().optional(),
        tags: z.record(z.string()).optional(),
        locked: z.boolean().optional(),
        etag: z.string().optional(),
        last_modified: z.string().optional(),
      })
      .strict()
      .optional()
      .describe("The key-value to create"),
    ...commonShape,
  })
  .strict();

const lockSchema = z
  .object({
    key: keyPathSchema,
    label: labelSchema,
    ifMatch: ifMatchSchema,
    ifNoneMatch: ifNoneMatchSchema,
    ...commonShape,
  })
  .strict();

const labelsSchema = z
  .object({
    name: z.string().optional().describe("A filter for the name of the returned labels"),
    after: afterSchema,
    acceptDatetime: acceptDatetimeSchema,
    select: labelSelectSchema,
    ...commonShape,
  })
  .strict();

const revisionsSchema = z
  .object({
    key: z.string().optional().describe("A filter used to match keys"),
    label: z.string().optional().describe("A filter used to match labels"),
    after: afterSchema,
    acceptDatetime: acceptDatetimeSchema,
    select: kvSelectSchema,
    ...commonShape,
  })
  .strict();

type KeysInput = z.infer<typeof keysSchema>;
type KeyValuesInput = z.infer<typeof keyValuesSchema>;
type KeyValueItemInput = z.infer<typeof keyValueItemSchema>;
type PutKeyValueInput = z.infer<typeof putKeyValueSchema>;
type LockInput = z.infer<typeof lockSchema>;
type LabelsInput = z.infer<typeof labelsSchema>;
type RevisionsInput = z.infer<typeof revisionsSchema>;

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
    const detail = error.issues.map((issue) => `${issue.path.join(".") || "input"}: ${issue.message}`);
    return { content: [{ type: "text", text: `Invalid input: ${detail.join("; ")}` }], isError: true };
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
      name: "get_keys",
      description: `Gets a list of keys from GET ${KEYS_PATH}.`,
      method: "GET",
      path: KEYS_PATH,
      operationId: "GetKeys",
      inputSchema: keysSchema,
      handler: (input) =>
        run(keysSchema, input, async (parsed: KeysInput): Promise<KeyListResult> =>
          client.getKeys({ ...parsed })
        ),
    },
    {
      name: "check_keys",
      description: `Requests the headers and status of the given resource from HEAD ${KEYS_PATH}.`,
      method: "HEAD",
      path: KEYS_PATH,
      operationId: "CheckKeys",
      inputSchema: keysSchema,
      handler: (input) =>
        run(keysSchema, input, async (parsed: KeysInput): Promise<HeadResult> =>
          client.checkKeys({ ...parsed })
        ),
    },
    {
      name: "get_key_values",
      description: `Gets a list of key-values from GET ${KV_PATH}.`,
      method: "GET",
      path: KV_PATH,
      operationId: "GetKeyValues",
      inputSchema: keyValuesSchema,
      handler: (input) =>
        run(keyValuesSchema, input, async (parsed: KeyValuesInput): Promise<KeyValueListResult> =>
          client.getKeyValues({ ...parsed })
        ),
    },
    {
      name: "check_key_values",
      description: `Requests the headers and status of the given resource from HEAD ${KV_PATH}.`,
      method: "HEAD",
      path: KV_PATH,
      operationId: "CheckKeyValues",
      inputSchema: keyValuesSchema,
      handler: (input) =>
        run(keyValuesSchema, input, async (parsed: KeyValuesInput): Promise<HeadResult> =>
          client.checkKeyValues({ ...parsed })
        ),
    },
    {
      name: "get_key_value",
      description: `Gets a single key-value from GET ${KV_ITEM_PATH}.`,
      method: "GET",
      path: KV_ITEM_PATH,
      operationId: "GetKeyValue",
      inputSchema: keyValueItemSchema,
      handler: (input) =>
        run(keyValueItemSchema, input, async (parsed: KeyValueItemInput): Promise<KeyValue> =>
          client.getKeyValue({ ...parsed })
        ),
    },
    {
      name: "check_key_value",
      description: `Requests the headers and status of the given resource from HEAD ${KV_ITEM_PATH}.`,
      method: "HEAD",
      path: KV_ITEM_PATH,
      operationId: "CheckKeyValue",
      inputSchema: keyValueItemSchema,
      handler: (input) =>
        run(keyValueItemSchema, input, async (parsed: KeyValueItemInput): Promise<HeadResult> =>
          client.checkKeyValue({ ...parsed })
        ),
    },
    {
      name: "put_key_value",
      description: `Creates a key-value with PUT ${KV_ITEM_PATH}.`,
      method: "PUT",
      path: KV_ITEM_PATH,
      operationId: "PutKeyValue",
      inputSchema: putKeyValueSchema,
      handler: (input) =>
        run(putKeyValueSchema, input, async (parsed: PutKeyValueInput): Promise<KeyValue> =>
          client.putKeyValue({ ...parsed })
        ),
    },
    {
      name: "delete_key_value",
      description: `Deletes a key-value with DELETE ${KV_ITEM_PATH}.`,
      method: "DELETE",
      path: KV_ITEM_PATH,
      operationId: "DeleteKeyValue",
      inputSchema: keyValueItemSchema,
      handler: (input) =>
        run(
          keyValueItemSchema,
          input,
          async (parsed: KeyValueItemInput): Promise<KeyValue | undefined> =>
            client.deleteKeyValue({ ...parsed })
        ),
    },
    {
      name: "get_labels",
      description: `Gets a list of labels from GET ${LABELS_PATH}.`,
      method: "GET",
      path: LABELS_PATH,
      operationId: "GetLabels",
      inputSchema: labelsSchema,
      handler: (input) =>
        run(labelsSchema, input, async (parsed: LabelsInput): Promise<LabelListResult> =>
          client.getLabels({ ...parsed })
        ),
    },
    {
      name: "check_labels",
      description: `Requests the headers and status of the given resource from HEAD ${LABELS_PATH}.`,
      method: "HEAD",
      path: LABELS_PATH,
      operationId: "CheckLabels",
      inputSchema: labelsSchema,
      handler: (input) =>
        run(labelsSchema, input, async (parsed: LabelsInput): Promise<HeadResult> =>
          client.checkLabels({ ...parsed })
        ),
    },
    {
      name: "put_lock",
      description: `Locks a key-value with PUT ${LOCK_PATH}.`,
      method: "PUT",
      path: LOCK_PATH,
      operationId: "PutLock",
      inputSchema: lockSchema,
      handler: (input) =>
        run(lockSchema, input, async (parsed: LockInput): Promise<KeyValue> =>
          client.putLock({ ...parsed })
        ),
    },
    {
      name: "delete_lock",
      description: `Unlocks a key-value with DELETE ${LOCK_PATH}.`,
      method: "DELETE",
      path: LOCK_PATH,
      operationId: "DeleteLock",
      inputSchema: lockSchema,
      handler: (input) =>
        run(lockSchema, input, async (parsed: LockInput): Promise<KeyValue> =>
          client.deleteLock({ ...parsed })
        ),
    },
    {
      name: "get_revisions",
      description: `Gets a list of key-value revisions from GET ${REVISIONS_PATH}.`,
      method: "GET",
      path: REVISIONS_PATH,
      operationId: "GetRevisions",
      inputSchema: revisionsSchema,
      handler: (input) =>
        run(revisionsSchema, input, async (parsed: RevisionsInput): Promise<KeyValueListResult> =>
          client.getRevisions({ ...parsed })
        ),
    },
    {
      name: "check_revisions",
      description: `Requests the headers and status of the given resource from HEAD ${REVISIONS_PATH}.`,
      method: "HEAD",
      path: REVISIONS_PATH,
      operationId: "CheckRevisions",
      inputSchema: revisionsSchema,
      handler: (input) =>
        run(revisionsSchema, input, async (parsed: RevisionsInput): Promise<HeadResult> =>
          client.checkRevisions({ ...parsed })
        ),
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
