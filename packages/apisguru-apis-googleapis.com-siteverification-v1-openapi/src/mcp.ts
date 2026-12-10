import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type GetTokenResponse,
  type StandardParams,
  type WebResource,
  type WebResourceList,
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

/** Semantic MCP server exposing every operation of the Google Site Verification API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-googleapis.com-siteverification-v1-openapi";
const SERVER_VERSION = "0.0.1";

const siteSchema = z
  .object({
    identifier: z
      .string()
      .min(1)
      .optional()
      .describe("URL when type is SITE, domain name when type is INET_DOMAIN"),
    type: z.enum(["SITE", "INET_DOMAIN"]).optional().describe("The type of resource to be verified"),
  })
  .strict();

const webResourceSchema = z
  .object({
    id: z.string().min(1).optional().describe("Identifier of the verified site or domain"),
    owners: z.array(z.string().min(1)).optional().describe("Email addresses of all verified owners"),
    site: siteSchema.optional().describe("The address and type of a site"),
  })
  .strict();

const standardParamsSchema = z
  .object({
    alt: z.string().min(1).optional().describe("Data format for the response, e.g. json"),
    fields: z.string().min(1).optional().describe("Selector specifying which fields to include"),
    key: z.string().min(1).optional().describe("API key for the project"),
    oauth_token: z.string().min(1).optional().describe("OAuth 2.0 token for the current user"),
    prettyPrint: z.boolean().optional().describe("Return the response with indentation"),
    quotaUser: z.string().max(40).optional().describe("Opaque user string for quota purposes"),
    userIp: z.string().min(1).optional().describe("Deprecated, use quotaUser instead"),
  })
  .strict();

const getTokenSchema = z
  .object({
    site: siteSchema.optional().describe("The site for which a verification token will be generated"),
    verificationMethod: z
      .string()
      .min(1)
      .optional()
      .describe("FILE or META for sites, DNS for domains"),
    params: standardParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const listSchema = z
  .object({
    params: standardParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const insertSchema = z
  .object({
    verificationMethod: z
      .string()
      .min(1)
      .describe("The method to use for verifying a site or domain, e.g. FILE, META or DNS"),
    resource: webResourceSchema.describe("The website or domain resource to verify"),
    params: standardParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const idSchema = z
  .object({
    id: z.string().min(1).describe("The id of a verified site or domain"),
    params: standardParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

const idBodySchema = z
  .object({
    id: z.string().min(1).describe("The id of a verified site or domain"),
    resource: webResourceSchema.describe("The updated website or domain resource"),
    params: standardParamsSchema.optional().describe("Standard Google API query parameters"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
  const text = typeof data === "string" ? data : JSON.stringify(data ?? null);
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

function queryParams(params: StandardParams | undefined): StandardParams {
  return params ?? {};
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_verification_token",
      description:
        "Get a verification token for placing on a website or domain from POST /token.",
      method: "POST",
      path: "/token",
      operationId: "siteVerification.webResource.getToken",
      inputSchema: getTokenSchema,
      handler: (input) =>
        run(getTokenSchema, input, async (parsed): Promise<GetTokenResponse> =>
          client.getToken(
            { site: parsed.site, verificationMethod: parsed.verificationMethod },
            queryParams(parsed.params)
          )
        ),
    },
    {
      name: "list_web_resources",
      description: "Get the list of your verified websites and domains from GET /webResource.",
      method: "GET",
      path: "/webResource",
      operationId: "siteVerification.webResource.list",
      inputSchema: listSchema,
      handler: (input) =>
        run(listSchema, input, async (parsed): Promise<WebResourceList> =>
          client.listWebResources(queryParams(parsed.params))
        ),
    },
    {
      name: "insert_web_resource",
      description: "Attempt verification of a website or domain via POST /webResource.",
      method: "POST",
      path: "/webResource",
      operationId: "siteVerification.webResource.insert",
      inputSchema: insertSchema,
      handler: (input) =>
        run(insertSchema, input, async (parsed): Promise<WebResource> =>
          client.insertWebResource(
            parsed.verificationMethod,
            parsed.resource,
            queryParams(parsed.params)
          )
        ),
    },
    {
      name: "delete_web_resource",
      description: "Relinquish ownership of a website or domain via DELETE /webResource/{id}.",
      method: "DELETE",
      path: "/webResource/{id}",
      operationId: "siteVerification.webResource.delete",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<{ deleted: string }> => {
          await client.deleteWebResource(parsed.id, queryParams(parsed.params));
          return { deleted: parsed.id };
        }),
    },
    {
      name: "get_web_resource",
      description: "Get the most current data for a website or domain from GET /webResource/{id}.",
      method: "GET",
      path: "/webResource/{id}",
      operationId: "siteVerification.webResource.get",
      inputSchema: idSchema,
      handler: (input) =>
        run(idSchema, input, async (parsed): Promise<WebResource> =>
          client.getWebResource(parsed.id, queryParams(parsed.params))
        ),
    },
    {
      name: "patch_web_resource",
      description:
        "Modify the list of owners for your website or domain with patch semantics via PATCH /webResource/{id}.",
      method: "PATCH",
      path: "/webResource/{id}",
      operationId: "siteVerification.webResource.patch",
      inputSchema: idBodySchema,
      handler: (input) =>
        run(idBodySchema, input, async (parsed): Promise<WebResource> =>
          client.patchWebResource(parsed.id, parsed.resource, queryParams(parsed.params))
        ),
    },
    {
      name: "update_web_resource",
      description: "Modify the list of owners for your website or domain via PUT /webResource/{id}.",
      method: "PUT",
      path: "/webResource/{id}",
      operationId: "siteVerification.webResource.update",
      inputSchema: idBodySchema,
      handler: (input) =>
        run(idBodySchema, input, async (parsed): Promise<WebResource> =>
          client.updateWebResource(parsed.id, parsed.resource, queryParams(parsed.params))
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
