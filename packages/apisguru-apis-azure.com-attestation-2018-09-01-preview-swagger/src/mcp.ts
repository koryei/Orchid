import { z } from "zod";
import {
  AttestationClient,
  ApiError,
  TEE_KINDS,
  type AttestationCertificates,
  type AttestationPolicy,
  type MetadataConfiguration,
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

/** Semantic MCP server exposing every operation of the Azure Attestation API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-azure.com-attestation-2018-09-01-preview-swagger";
const SERVER_VERSION = "0.0.1";

const teeSchema = z.enum(TEE_KINDS).describe("Trusted execution environment used to validate the evidence.");
const jwsSchema = z
  .string()
  .min(1)
  .describe("JSON Web Signature (RFC7515) expressing the policy document.");

const policyParamsSchema = z.object({ tee: teeSchema }).strict();

const policyWithBodySchema = z.object({ tee: teeSchema, jws: jwsSchema }).strict();

const emptyInputSchema = z.object({}).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => issue.message).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: AttestationClient): readonly McpTool[] {
  return [
    {
      name: "metadata_configuration_get",
      description:
        "Retrieves the OpenID Configuration metadata about the attestation signing keys in use by the service.",
      method: "GET",
      path: "/.well-known/openid-configuration",
      operationId: "MetadataConfiguration_Get",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(
          emptyInputSchema,
          input,
          async (): Promise<MetadataConfiguration> => client.getMetadataConfiguration()
        ),
    },
    {
      name: "certs_get",
      description: "Retrieves the attestation signing certificates in use by the attestation service.",
      method: "GET",
      path: "/certs",
      operationId: "Certs_Get",
      inputSchema: emptyInputSchema,
      handler: (input) =>
        run(emptyInputSchema, input, async (): Promise<AttestationCertificates> => client.getCertificates()),
    },
    {
      name: "policy_get",
      description: "Retrieves the current attestation policy for a given kind of TEE.",
      method: "GET",
      path: "/operations/policy/current",
      operationId: "Policy_Get",
      inputSchema: policyParamsSchema,
      handler: (input) =>
        run(
          policyParamsSchema,
          input,
          async (parsed): Promise<AttestationPolicy> => client.getPolicy({ tee: parsed.tee })
        ),
    },
    {
      name: "policy_reset",
      description:
        "Resets the attestation policy for the specified tenant and TEE, reverting to the default policy.",
      method: "POST",
      path: "/operations/policy/current",
      operationId: "Policy_Reset",
      inputSchema: policyWithBodySchema,
      handler: (input) =>
        run(
          policyWithBodySchema,
          input,
          async (parsed): Promise<string> => client.resetPolicy({ tee: parsed.tee }, parsed.jws)
        ),
    },
    {
      name: "policy_set",
      description: "Sets the attestation policy for a given kind of TEE.",
      method: "PUT",
      path: "/operations/policy/current",
      operationId: "Policy_Set",
      inputSchema: policyWithBodySchema,
      handler: (input) =>
        run(policyWithBodySchema, input, async (parsed): Promise<null> => {
          await client.setPolicy({ tee: parsed.tee }, parsed.jws);
          return null;
        }),
    },
    {
      name: "policy_prepare_to_set",
      description:
        "Accepts a new policy document and returns a JWT used in preparation to set the attestation policy.",
      method: "POST",
      path: "/operations/policy/updatepolicy",
      operationId: "Policy_PrepareToSet",
      inputSchema: policyWithBodySchema,
      handler: (input) =>
        run(
          policyWithBodySchema,
          input,
          async (parsed): Promise<string> => client.prepareToSetPolicy({ tee: parsed.tee }, parsed.jws)
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AttestationClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AttestationClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AttestationClient());
