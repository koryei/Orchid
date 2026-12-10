/**
 * Semantic MCP (Model Context Protocol) surface for the Google Keep API v1.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link KeepClient}.
 */
import { z } from "zod";
import { KeepClient } from "./client";

/** A single MCP tool exposing one Google Keep operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodType<unknown>;
  readonly handler: (args: unknown, client: KeepClient) => Promise<unknown>;
}

interface ToolConfig<S extends z.ZodType<unknown>> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: KeepClient) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function defineTool<S extends z.ZodType<unknown>>(config: ToolConfig<S>): McpTool {
  return {
    name: config.name,
    description: config.description,
    method: config.method,
    path: config.path,
    inputSchema: config.inputSchema,
    handler: (args: unknown, client: KeepClient): Promise<unknown> =>
      config.handler(config.inputSchema.parse(args), client),
  };
}

// ---- shared parameter schemas (components/parameters) ----------------------

const systemQueryFields = {
  "$.xgafv": z.enum(["1", "2"]).optional().describe("V1 error format."),
  access_token: z.string().optional().describe("OAuth access token."),
  alt: z.enum(["json", "media", "proto"]).optional().describe("Data format for response."),
  callback: z.string().optional().describe("JSONP callback."),
  fields: z.string().optional().describe("Selector specifying which fields to include in a partial response."),
  key: z.string().optional().describe("API key identifying your project."),
  oauth_token: z.string().optional().describe("OAuth 2.0 token for the current user."),
  prettyPrint: z.boolean().optional().describe("Returns response with indentations and line breaks."),
  quotaUser: z.string().max(40).optional().describe("Opaque quota identifier for server-side applications."),
  upload_protocol: z.string().optional().describe("Upload protocol for media."),
  uploadType: z.string().optional().describe("Legacy upload protocol for media."),
};

// ---- component schemas (components/schemas) --------------------------------

const textContentSchema = z.object({ text: z.string().optional() }).strict();

const listItemLeafSchema = z.object({ checked: z.boolean().optional(), text: textContentSchema.optional() }).strict();

const listItemSchema = z
  .object({
    checked: z.boolean().optional(),
    childListItems: z.array(listItemLeafSchema).optional(),
    text: textContentSchema.optional(),
  })
  .strict();

const listContentSchema = z.object({ listItems: z.array(listItemSchema).optional() }).strict();

const sectionSchema = z.object({ list: listContentSchema.optional(), text: textContentSchema.optional() }).strict();

const attachmentSchema = z.object({ mimeType: z.array(z.string()).optional(), name: z.string().optional() }).strict();

const familySchema = z.record(z.string(), z.unknown());

const groupSchema = z.object({ email: z.string().optional() }).strict();

const userSchema = z.object({ email: z.string().optional() }).strict();

const permissionSchema = z
  .object({
    deleted: z.boolean().optional(),
    email: z.string().optional(),
    family: familySchema.optional(),
    group: groupSchema.optional(),
    name: z.string().optional(),
    role: z.enum(["ROLE_UNSPECIFIED", "OWNER", "WRITER"]).optional(),
    user: userSchema.optional(),
  })
  .strict();

const noteSchema = z
  .object({
    attachments: z.array(attachmentSchema).optional(),
    body: sectionSchema.optional(),
    createTime: z.string().optional(),
    name: z.string().optional(),
    permissions: z.array(permissionSchema).optional(),
    title: z.string().max(1000).optional(),
    trashTime: z.string().optional(),
    trashed: z.boolean().optional(),
    updateTime: z.string().optional(),
  })
  .strict();

const createPermissionRequestSchema = z
  .object({ parent: z.string().optional(), permission: permissionSchema.optional() })
  .strict();

const batchCreatePermissionsRequestSchema = z
  .object({ requests: z.array(createPermissionRequestSchema).optional() })
  .strict();

const batchDeletePermissionsRequestSchema = z.object({ names: z.array(z.string()).optional() }).strict();

// ---- resource identifiers -------------------------------------------------

const nameParam = z
  .string()
  .min(1)
  .max(512)
  .describe("Required. Resource name of the note, for example `notes/{note}`.");

const parentParam = z
  .string()
  .min(1)
  .max(512)
  .describe("The parent resource shared by all permissions, in the form `notes/{note}`.");

// ---- tools ---------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  defineTool({
    name: "list_notes",
    description:
      "Lists notes. Every list call returns a page of results with `pageSize` as the upper bound, plus a `nextPageToken` when more notes remain.",
    method: "GET",
    path: "/v1/notes",
    inputSchema: z
      .object({
        filter: z.string().optional().describe("Filter for list results using the Google AIP filtering spec."),
        pageSize: z.number().int().nonnegative().optional().describe("The maximum number of results to return."),
        pageToken: z.string().optional().describe("The previous page's `nextPageToken` field."),
        ...systemQueryFields,
      })
      .strict(),
    handler: (input, client) => client.listNotes(input),
  }),
  defineTool({
    name: "create_note",
    description: "Creates a new note.",
    method: "POST",
    path: "/v1/notes",
    inputSchema: z
      .object({
        body: noteSchema.describe("The note to create."),
        ...systemQueryFields,
      })
      .strict(),
    handler: (input, client) => {
      const { body, ...query } = input;
      return client.createNote(body, query);
    },
  }),
  defineTool({
    name: "get_note",
    description: "Gets a note by resource name.",
    method: "GET",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: nameParam,
        mimeType: z
          .string()
          .optional()
          .describe("The IANA MIME type format requested when downloading attachment media."),
        ...systemQueryFields,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...query } = input;
      return client.getNote(name, query);
    },
  }),
  defineTool({
    name: "delete_note",
    description:
      "Deletes a note. The caller must have the `OWNER` role on the note. Deleting a note removes the resource immediately and cannot be undone.",
    method: "DELETE",
    path: "/v1/{name}",
    inputSchema: z
      .object({
        name: nameParam.describe("Required. Name of the note to delete."),
        ...systemQueryFields,
      })
      .strict(),
    handler: (input, client) => {
      const { name, ...query } = input;
      return client.deleteNote(name, query);
    },
  }),
  defineTool({
    name: "batch_create_permissions",
    description:
      "Creates one or more permissions on the note. Only permissions with the `WRITER` role may be created. If adding any permission fails, the entire request fails and no changes are made.",
    method: "POST",
    path: "/v1/{parent}/permissions:batchCreate",
    inputSchema: z
      .object({
        parent: parentParam,
        body: batchCreatePermissionsRequestSchema.describe("The permissions to create."),
        ...systemQueryFields,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...query } = input;
      return client.batchCreatePermissions(parent, body, query);
    },
  }),
  defineTool({
    name: "batch_delete_permissions",
    description:
      "Deletes one or more permissions on the note. The specified entities immediately lose access. A permission with the `OWNER` role cannot be removed.",
    method: "POST",
    path: "/v1/{parent}/permissions:batchDelete",
    inputSchema: z
      .object({
        parent: parentParam,
        body: batchDeletePermissionsRequestSchema.describe("The permissions to delete."),
        ...systemQueryFields,
      })
      .strict(),
    handler: (input, client) => {
      const { parent, body, ...query } = input;
      return client.batchDeletePermissions(parent, body, query);
    },
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: KeepClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
