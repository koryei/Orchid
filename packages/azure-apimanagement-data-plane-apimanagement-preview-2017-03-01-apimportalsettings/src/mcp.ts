import { z } from "zod";
import {
  ApiError,
  OrchidClient,
  type ClientOptions,
  type PortalDelegationSettings,
  type PortalSigninSettings,
  type PortalSignupSettings,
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

/** Semantic MCP server exposing every operation of the developer portal settings API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "azure-apimanagement-data-plane-apimanagement-preview-2017-03-01-apimportalsettings";
const SERVER_VERSION = "2017-03-01";

const SIGNIN_PATH = "/portalsettings/signin";
const SIGNUP_PATH = "/portalsettings/signup";
const DELEGATION_PATH = "/portalsettings/delegation";

const ifMatch = z
  .string()
  .min(1)
  .describe('Entity state (Etag) version, "*" applies the operation unconditionally');

const signInBody = z
  .object({
    enabled: z.boolean().optional().describe("Redirect Anonymous users to the Sign-In page."),
  })
  .strict()
  .describe("Sign-In settings for the Developer Portal.");

const termsOfService = z
  .object({
    text: z.string().optional().describe("A terms of service text."),
    enabled: z.boolean().optional().describe("Display terms of service during a sign-up process."),
    consentRequired: z.boolean().optional().describe("Ask user for consent to the terms of service."),
  })
  .strict()
  .describe("Terms of service contract properties.");

const signUpBody = z
  .object({
    enabled: z.boolean().optional().describe("Allow users to sign up on a developer portal."),
    termsOfService: termsOfService.optional(),
  })
  .strict()
  .describe("Sign-up settings contract properties.");

const delegationBody = z
  .object({
    url: z.string().optional().describe("A delegation Url."),
    validationKey: z
      .string()
      .optional()
      .describe("A base64-encoded validation key to validate the request origin."),
    subscriptions: z
      .object({
        enabled: z.boolean().optional().describe("Enable or disable delegation for subscriptions."),
      })
      .strict()
      .optional(),
    userRegistration: z
      .object({
        enabled: z
          .boolean()
          .optional()
          .describe("Enable or disable delegation for user registration."),
      })
      .strict()
      .optional(),
  })
  .strict()
  .describe("Delegation settings for a developer portal.");

const emptySchema = z.object({}).strict().describe("No input parameters.");
const updateSchema = <Body extends z.ZodTypeAny>(body: Body): z.ZodObject<{ ifMatch: typeof ifMatch; body: Body }> =>
  z.object({ ifMatch, body }) as z.ZodObject<{ ifMatch: typeof ifMatch; body: Body }>;
const putSchema = <Body extends z.ZodTypeAny>(body: Body): z.ZodObject<{ body: Body }> =>
  z.object({ body }) as z.ZodObject<{ body: Body }>;

const signInUpdateSchema = updateSchema(signInBody);
const signUpUpdateSchema = updateSchema(signUpBody);
const delegationUpdateSchema = updateSchema(delegationBody);
const signInPutSchema = putSchema(signInBody);
const signUpPutSchema = putSchema(signUpBody);
const delegationPutSchema = putSchema(delegationBody);

function textResult(data: unknown): McpToolResult {
  if (data === undefined) {
    return { content: [{ type: "text", text: "ok" }] };
  }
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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "sign_in_settings_get",
      description: "Get Sign-In settings of the developer portal.",
      method: "GET",
      path: SIGNIN_PATH,
      operationId: "SignInSettings_Get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<PortalSigninSettings> => client.signInSettingsGet()),
    },
    {
      name: "sign_in_settings_update",
      description: "Update Sign-In settings. Requires an If-Match entity state version.",
      method: "PATCH",
      path: SIGNIN_PATH,
      operationId: "SignInSettings_Update",
      inputSchema: signInUpdateSchema,
      handler: (input) =>
        run(signInUpdateSchema, input, async (parsed): Promise<string> => {
          await client.signInSettingsUpdate(parsed.body, { ifMatch: parsed.ifMatch });
          return "updated";
        }),
    },
    {
      name: "sign_in_settings_create_or_update",
      description: "Create or update Sign-In settings.",
      method: "PUT",
      path: SIGNIN_PATH,
      operationId: "SignInSettings_CreateOrUpdate",
      inputSchema: signInPutSchema,
      handler: (input) =>
        run(signInPutSchema, input, async (parsed): Promise<PortalSigninSettings | undefined> =>
          client.signInSettingsCreateOrUpdate(parsed.body)
        ),
    },
    {
      name: "sign_up_settings_get",
      description: "Get Sign-Up settings of the developer portal.",
      method: "GET",
      path: SIGNUP_PATH,
      operationId: "SignUpSettings_Get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(emptySchema, input, async (): Promise<PortalSignupSettings> => client.signUpSettingsGet()),
    },
    {
      name: "sign_up_settings_update",
      description: "Update Sign-Up settings. Requires an If-Match entity state version.",
      method: "PATCH",
      path: SIGNUP_PATH,
      operationId: "SignUpSettings_Update",
      inputSchema: signUpUpdateSchema,
      handler: (input) =>
        run(signUpUpdateSchema, input, async (parsed): Promise<string> => {
          await client.signUpSettingsUpdate(parsed.body, { ifMatch: parsed.ifMatch });
          return "updated";
        }),
    },
    {
      name: "sign_up_settings_create_or_update",
      description: "Create or update Sign-Up settings.",
      method: "PUT",
      path: SIGNUP_PATH,
      operationId: "SignUpSettings_CreateOrUpdate",
      inputSchema: signUpPutSchema,
      handler: (input) =>
        run(signUpPutSchema, input, async (parsed): Promise<PortalSignupSettings | undefined> =>
          client.signUpSettingsCreateOrUpdate(parsed.body)
        ),
    },
    {
      name: "delegation_settings_get",
      description: "Get Delegation settings of the developer portal.",
      method: "GET",
      path: DELEGATION_PATH,
      operationId: "DelegationSettings_Get",
      inputSchema: emptySchema,
      handler: (input) =>
        run(
          emptySchema,
          input,
          async (): Promise<PortalDelegationSettings> => client.delegationSettingsGet()
        ),
    },
    {
      name: "delegation_settings_update",
      description: "Update Delegation settings. Requires an If-Match entity state version.",
      method: "PATCH",
      path: DELEGATION_PATH,
      operationId: "DelegationSettings_Update",
      inputSchema: delegationUpdateSchema,
      handler: (input) =>
        run(delegationUpdateSchema, input, async (parsed): Promise<string> => {
          await client.delegationSettingsUpdate(parsed.body, { ifMatch: parsed.ifMatch });
          return "updated";
        }),
    },
    {
      name: "delegation_settings_create_or_update",
      description: "Create or update Delegation settings.",
      method: "PUT",
      path: DELEGATION_PATH,
      operationId: "DelegationSettings_CreateOrUpdate",
      inputSchema: delegationPutSchema,
      handler: (input) =>
        run(delegationPutSchema, input, async (parsed): Promise<PortalDelegationSettings | undefined> =>
          client.delegationSettingsCreateOrUpdate(parsed.body)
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
