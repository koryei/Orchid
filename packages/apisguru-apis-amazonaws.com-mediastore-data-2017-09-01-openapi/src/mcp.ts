/**
 * Semantic MCP server for the AWS Elemental MediaStore Data Plane
 * (2017-09-01).
 *
 * Every OpenAPI operation is exposed as one MCP tool with a strict Zod input
 * schema and an executable handler wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import {
  MediaStoreDataClient,
  type DeleteObjectResponse,
  type DescribeObjectResult,
  type GetObjectResult,
  type JsonObject,
  type ListItemsResponse,
  type PutObjectResponse,
} from "./client";

const MAX_PATH_LENGTH = 900;

const objectPathSchema = z
  .string()
  .min(1)
  .max(MAX_PATH_LENGTH)
  .describe(
    "The path (including the file name) where the object is stored, e.g. premium/canada/mlaw.avi. Do not include the container name."
  );

const listPathSchema = z
  .string()
  .max(MAX_PATH_LENGTH)
  .describe("The folder path to list. Omit or use '/' for the container root.")
  .optional();

const maxResultsSchema = z
  .number()
  .int()
  .min(1)
  .max(1000)
  .describe("The maximum number of results to return per request (1-1000, default 1000).")
  .optional();

const nextTokenSchema = z
  .string()
  .min(1)
  .describe("Pagination token from a previous ListItems response; expires after 15 minutes.")
  .optional();

const rangeSchema = z
  .string()
  .regex(/^bytes=(?:\d+-\d*|\d*-\d+)$/)
  .describe("The byte range to retrieve, e.g. bytes=0-1023.")
  .optional();

const contentTypeSchema = z
  .string()
  .regex(/^[\w\-/.+]{1,255}$/)
  .describe("The MIME type of the object, e.g. video/x-msvideo.")
  .optional();

const cacheControlSchema = z
  .string()
  .describe("Cache-Control header value stored with the object.")
  .optional();

const storageClassSchema = z
  .enum(["TEMPORAL"])
  .describe("The storage class of a PutObject request; TEMPORAL is the only supported value.")
  .optional();

const uploadAvailabilitySchema = z
  .enum(["STANDARD", "STREAMING"])
  .describe(
    "Whether the object is downloadable while still uploading. STREAMING requires chunked transfer encoding."
  )
  .optional();

const bodySchema = z
  .string()
  .describe("The bytes to be stored, sent as UTF-8 text.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: MediaStoreDataClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: MediaStoreDataClient) => Promise<unknown>;
}

let sharedClient: MediaStoreDataClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): MediaStoreDataClient {
  if (sharedClient === null) {
    sharedClient = new MediaStoreDataClient();
  }
  return sharedClient;
}

function defineTool<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (input: unknown, client?: MediaStoreDataClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      const active = client ?? getSharedClient();
      return spec.handler(parsed, active);
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "DeleteObject",
    description: "Deletes the object stored at the given path in the container.",
    method: "DELETE",
    path: "/{Path}",
    inputSchema: z.object({ path: objectPathSchema }),
    handler: (input, client) => client.deleteObject(input),
  }),
  defineTool({
    name: "DescribeObject",
    description: "Returns the headers (ETag, length, type, last modified) of an object.",
    method: "HEAD",
    path: "/{Path}",
    inputSchema: z.object({ path: objectPathSchema }),
    handler: (input, client) => client.describeObject(input),
  }),
  defineTool({
    name: "GetObject",
    description: "Downloads the object at the given path, optionally a byte range.",
    method: "GET",
    path: "/{Path}",
    inputSchema: z.object({ path: objectPathSchema, range: rangeSchema }),
    handler: (input, client) => client.getObject(input),
  }),
  defineTool({
    name: "PutObject",
    description: "Uploads an object to the given path with optional metadata headers.",
    method: "PUT",
    path: "/{Path}",
    inputSchema: z.object({
      path: objectPathSchema,
      body: bodySchema,
      contentType: contentTypeSchema,
      cacheControl: cacheControlSchema,
      storageClass: storageClassSchema,
      uploadAvailability: uploadAvailabilitySchema,
    }),
    handler: (input, client) => client.putObject(input),
  }),
  defineTool({
    name: "ListItems",
    description: "Lists metadata entries for the folders and objects under a folder path.",
    method: "GET",
    path: "/",
    inputSchema: z.object({
      path: listPathSchema,
      maxResults: maxResultsSchema,
      nextToken: nextTokenSchema,
    }),
    handler: (input, client) => client.listItems(input),
  }),
];

/** Returns the tool registered under `name`, if any. */
export function findTool(name: string): McpTool | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

/** Invokes a tool by name with raw input, validating it against its Zod schema. */
export async function callTool(
  name: string,
  input: JsonObject,
  client?: MediaStoreDataClient
): Promise<unknown> {
  const tool = findTool(name);
  if (tool === undefined) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

/** Lists the tools in MCP `tools/list` shape. */
export function listTools(): Array<{ name: string; description: string; inputSchema: z.ZodTypeAny }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}

export type {
  DeleteObjectResponse,
  DescribeObjectResult,
  GetObjectResult,
  ListItemsResponse,
  PutObjectResponse,
};
