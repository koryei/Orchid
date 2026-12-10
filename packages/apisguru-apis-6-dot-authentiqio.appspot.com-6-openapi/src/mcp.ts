/**
 * Semantic MCP server for the Authentiq API (v6).
 * Each tool exposes a strict Zod input schema and an executable handler
 * wired to the zero-dependency SDK client.
 */
import { z } from "zod";
import { AuthentiqClient, createClient, DEFAULT_BASE_URL } from "./client.js";

export interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodObject<z.ZodRawShape>;
  readonly handler: (input: unknown, client?: AuthentiqClient) => Promise<unknown>;
}

interface ToolShape<S extends z.ZodObject<z.ZodRawShape>> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  handler: (input: z.infer<S>, client: AuthentiqClient) => Promise<unknown>;
}

function defineTool<S extends z.ZodObject<z.ZodRawShape>>(shape: ToolShape<S>): ToolDefinition {
  return {
    name: shape.name,
    description: shape.description,
    method: shape.method,
    path: shape.path,
    inputSchema: shape.inputSchema,
    handler: async (input: unknown, client?: AuthentiqClient): Promise<unknown> => {
      const parsed = shape.inputSchema.parse(input);
      const activeClient = client ?? createClient({ baseUrl: process.env.AUTHENTIQ_BASE_URL ?? DEFAULT_BASE_URL });
      return shape.handler(parsed, activeClient);
    },
  };
}

const pkSchema = z
  .string()
  .min(1)
  .max(128)
  .describe("Public Signing Key - Authentiq ID (43 chars)");
const jobSchema = z.string().min(1).max(64).describe("Job ID (20 chars)");
const jwtSchema = z.string().min(1).describe("JWT payload (application/jwt)");

export const MCP_TOOLS: ReadonlyArray<ToolDefinition> = [
  defineTool({
    name: "key_revoke_nosecret",
    description:
      "Revoke an Authentiq ID using email & phone. Without a code a verification code is emailed; repeat with the code to complete revocation.",
    method: "DELETE",
    path: "/key",
    inputSchema: z
      .object({
        email: z.string().email().describe("primary email associated to Key (ID)"),
        phone: z.string().min(1).describe("primary phone number, international representation"),
        code: z.string().optional().describe("verification code sent by email"),
      })
      .strict(),
    handler: (input, client) => client.keyRevokeNoSecret(input),
  }),
  defineTool({
    name: "key_register",
    description: "Register a new Authentiq ID from a self-signed JWT.",
    method: "POST",
    path: "/key",
    inputSchema: z.object({ jwt: jwtSchema }).strict(),
    handler: (input, client) => client.keyRegister(input.jwt),
  }),
  defineTool({
    name: "key_revoke",
    description: "Revoke an Identity (Key) with a revocation secret.",
    method: "DELETE",
    path: "/key/{PK}",
    inputSchema: z.object({ pk: pkSchema, secret: z.string().min(1).describe("revocation secret") }).strict(),
    handler: (input, client) => client.keyRevoke(input.pk, input.secret),
  }),
  defineTool({
    name: "key_retrieve",
    description: "Get public details of an Authentiq ID.",
    method: "GET",
    path: "/key/{PK}",
    inputSchema: z.object({ pk: pkSchema }).strict(),
    handler: (input, client) => client.keyRetrieve(input.pk),
  }),
  defineTool({
    name: "key_retrieve_head",
    description: "HEAD info on an Authentiq ID: existence, status code only.",
    method: "HEAD",
    path: "/key/{PK}",
    inputSchema: z.object({ pk: pkSchema }).strict(),
    handler: (input, client) => client.keyRetrieveHead(input.pk),
  }),
  defineTool({
    name: "key_update",
    description: "Update properties of an Authentiq ID from an issuer-signed JWT.",
    method: "POST",
    path: "/key/{PK}",
    inputSchema: z.object({ pk: pkSchema, jwt: jwtSchema }).strict(),
    handler: (input, client) => client.keyUpdate(input.pk, input.jwt),
  }),
  defineTool({
    name: "key_bind",
    description: "Update an Authentiq ID by replacing the object (bind email/phone hashes).",
    method: "PUT",
    path: "/key/{PK}",
    inputSchema: z.object({ pk: pkSchema, jwt: jwtSchema }).strict(),
    handler: (input, client) => client.keyBind(input.pk, input.jwt),
  }),
  defineTool({
    name: "push_login_request",
    description: "Push a sign-in request to the Authentiq app using a self-signed push token.",
    method: "POST",
    path: "/login",
    inputSchema: z
      .object({
        callback: z.string().min(1).describe("URI App will connect to"),
        pushToken: jwtSchema.describe("Push Token (application/jwt)"),
      })
      .strict(),
    handler: (input, client) => client.pushLoginRequest(input.callback, input.pushToken),
  }),
  defineTool({
    name: "sign_request",
    description: "Request scope verification for a set of claims (creates a verification job).",
    method: "POST",
    path: "/scope",
    inputSchema: z
      .object({
        claims: jwtSchema.describe("Claims of scope (application/jwt)"),
        test: z.number().int().optional().describe("test only mode, using test issuer"),
      })
      .strict(),
    handler: (input, client) => client.signRequest(input.claims, input.test),
  }),
  defineTool({
    name: "sign_delete",
    description: "Delete a verification job.",
    method: "DELETE",
    path: "/scope/{job}",
    inputSchema: z.object({ job: jobSchema }).strict(),
    handler: (input, client) => client.signDelete(input.job),
  }),
  defineTool({
    name: "sign_retrieve",
    description: "Get the status and current content of a verification job.",
    method: "GET",
    path: "/scope/{job}",
    inputSchema: z.object({ job: jobSchema }).strict(),
    handler: (input, client) => client.signRetrieve(input.job),
  }),
  defineTool({
    name: "sign_retrieve_head",
    description: "HEAD the status of a verification job.",
    method: "HEAD",
    path: "/scope/{job}",
    inputSchema: z.object({ job: jobSchema }).strict(),
    handler: (input, client) => client.signRetrieveHead(input.job),
  }),
  defineTool({
    name: "sign_confirm",
    description: "Confirm a scope verification job.",
    method: "POST",
    path: "/scope/{job}",
    inputSchema: z.object({ job: jobSchema }).strict(),
    handler: (input, client) => client.signConfirm(input.job),
  }),
  defineTool({
    name: "sign_update",
    description: "Authority updates a JWT with its signature for a confirmed job.",
    method: "PUT",
    path: "/scope/{job}",
    inputSchema: z.object({ job: jobSchema }).strict(),
    handler: (input, client) => client.signUpdate(input.job),
  }),
];

export function findTool(name: string): ToolDefinition | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}

export async function callTool(name: string, input: unknown, client?: AuthentiqClient): Promise<unknown> {
  const tool = findTool(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(input, client);
}

export function listTools(): ReadonlyArray<{ name: string; description: string; inputSchema: z.ZodObject<z.ZodRawShape> }> {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
  }));
}
