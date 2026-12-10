/**
 * Semantic MCP (Model Context Protocol) server surface for the Open Policy
 * Agent (OPA) REST API 0.28.0.
 *
 * Every operation of the OpenAPI document is exposed as a tool with a strict
 * Zod `inputSchema` and an executable `handler` wired to {@link OpaClient}.
 */
import { z } from "zod";
import { OpaClient } from "./client";

/** A single MCP tool exposing one OPA REST operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (args: unknown, client: OpaClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  name: string;
  description: string;
  method: string;
  path: string;
  inputSchema: S;
  call: (client: OpaClient, input: z.infer<S>) => Promise<unknown>;
}

/**
 * Builds a strongly typed {@link McpTool}: the handler receives the validated
 * schema output, while the exported tool re-validates untrusted input.
 */
function op<S extends z.ZodTypeAny>(spec: ToolSpec<S>): McpTool {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    inputSchema: spec.inputSchema,
    handler: (args: unknown, client: OpaClient): Promise<unknown> =>
      spec.call(client, spec.inputSchema.parse(args)),
  };
}

// ---- shared input schemas --------------------------------------------------

const documentPath = z
  .string()
  .min(1)
  .describe("A '/' delimited path into the OPA document tree, e.g. opa/examples/public_servers");

const jsonObject = z
  .record(z.unknown())
  .describe("Arbitrary JSON object sent as the request body");

const jsonValue = z
  .union([z.string(), z.number(), z.boolean(), z.null(), z.record(z.unknown()), z.array(z.unknown())])
  .describe("Arbitrary JSON document value");

const prettyOption = z.boolean().optional().describe("Return a human-readable response body");
const explainOption = z.string().optional().describe("Set to 'full' to include query explanations");
const metricsOption = z.boolean().optional().describe("Include compiler performance metrics");
const instrumentOption = z
  .boolean()
  .optional()
  .describe("Include additional performance metrics (significant overhead)");
const provenanceOption = z
  .boolean()
  .optional()
  .describe("Include build and version information in the response");

const policyId = z.string().min(1).describe("The name of a policy module");

const patchOperation = z
  .object({
    op: z.enum(["add", "remove", "replace", "move", "copy", "test"]),
    path: z.string().min(1).describe("JSON pointer to the target location"),
    value: z.record(z.unknown()).optional().describe("The value to add, replace or test"),
  })
  .strict();

// ---- tools ----------------------------------------------------------------

/**
 * Every tool exposed by the MCP server, one per OpenAPI `(METHOD, path)` pair.
 */
export const MCP_TOOLS: readonly McpTool[] = [
  op({
    name: "post_simple_query",
    description: "Execute a simple query against the data/system/main document.",
    method: "POST",
    path: "/",
    inputSchema: z
      .object({
        input: jsonObject.describe("The input document for the query"),
        pretty: prettyOption,
      })
      .strict(),
    call: (c, i) => c.postSimpleQuery(i.input, { pretty: i.pretty }),
  }),
  op({
    name: "get_health",
    description: "Verify that the OPA server is operational, optionally reporting bundle and plugin status.",
    method: "GET",
    path: "/health",
    inputSchema: z
      .object({
        bundles: z.boolean().optional().describe("Report on bundle activation status"),
        plugins: z.boolean().optional().describe("Report on plugin status"),
      })
      .strict(),
    call: (c, i) => c.getHealth({ bundles: i.bundles, plugins: i.plugins }),
  }),
  op({
    name: "get_document_with_web_hook",
    description: "Evaluate a webhook-style document query against a policy under /v0/data/{path}.",
    method: "POST",
    path: "/v0/data/{path}",
    inputSchema: z
      .object({
        path: documentPath,
        input: jsonObject.describe("The input document for the policy"),
        pretty: prettyOption,
      })
      .strict(),
    call: (c, i) => c.getDocumentWithWebHook(i.path, i.input, { pretty: i.pretty }),
  }),
  op({
    name: "post_compile",
    description: "Partially evaluate a Rego query and return a compiled, simplified policy.",
    method: "POST",
    path: "/v1/compile",
    inputSchema: z
      .object({
        query: jsonObject.describe("The compile request, containing 'query', optional 'input' and 'unknowns'"),
        pretty: prettyOption,
        explain: explainOption,
        metrics: metricsOption,
        instrument: instrumentOption,
      })
      .strict(),
    call: (c, i) =>
      c.postCompile(i.query, {
        pretty: i.pretty,
        explain: i.explain,
        metrics: i.metrics,
        instrument: i.instrument,
      }),
  }),
  op({
    name: "get_config",
    description: "Read the active OPA configuration, with credentials and private keys omitted.",
    method: "GET",
    path: "/v1/config",
    inputSchema: z.object({ pretty: prettyOption }).strict(),
    call: (c, i) => c.getConfig({ pretty: i.pretty }),
  }),
  op({
    name: "delete_document",
    description: "Delete an existing document from the OPA data store.",
    method: "DELETE",
    path: "/v1/data/{path}",
    inputSchema: z.object({ path: documentPath }).strict(),
    call: (c, i) => c.deleteDocument(i.path),
  }),
  op({
    name: "get_document",
    description: "Read the document at the given path, optionally with an input document.",
    method: "GET",
    path: "/v1/data/{path}",
    inputSchema: z
      .object({
        path: documentPath,
        input: jsonObject.optional().describe("Input document supplied to the query"),
        pretty: prettyOption,
        provenance: provenanceOption,
        explain: explainOption,
        metrics: metricsOption,
        instrument: instrumentOption,
      })
      .strict(),
    call: (c, i) =>
      c.getDocument(i.path, {
        input: i.input,
        pretty: i.pretty,
        provenance: i.provenance,
        explain: i.explain,
        metrics: i.metrics,
        instrument: i.instrument,
      }),
  }),
  op({
    name: "patch_document",
    description: "Update an existing document by applying JSON patch operations.",
    method: "PATCH",
    path: "/v1/data/{path}",
    inputSchema: z
      .object({
        path: documentPath,
        patches: z.array(patchOperation).min(1).describe("The list of JSON patch operations"),
      })
      .strict(),
    call: (c, i) => c.patchDocument(i.path, i.patches),
  }),
  op({
    name: "get_document_with_path",
    description: "Read the document at the given path using a supplied input document.",
    method: "POST",
    path: "/v1/data/{path}",
    inputSchema: z
      .object({
        path: documentPath,
        input: jsonObject.describe("The input document for the query"),
        pretty: prettyOption,
        provenance: provenanceOption,
        explain: explainOption,
        metrics: metricsOption,
        instrument: instrumentOption,
      })
      .strict(),
    call: (c, i) =>
      c.getDocumentWithPath(i.path, i.input, {
        pretty: i.pretty,
        provenance: i.provenance,
        explain: i.explain,
        metrics: i.metrics,
        instrument: i.instrument,
      }),
  }),
  op({
    name: "put_document",
    description: "Create or overwrite the document at the given path, creating parent documents as needed.",
    method: "PUT",
    path: "/v1/data/{path}",
    inputSchema: z
      .object({
        path: documentPath,
        document: jsonValue.describe("The JSON document to write"),
        ifNoneMatch: z
          .string()
          .optional()
          .describe("Set to '*' to avoid overwriting an existing document"),
      })
      .strict(),
    call: (c, i) => c.putDocument(i.path, i.document, { ifNoneMatch: i.ifNoneMatch }),
  }),
  op({
    name: "get_policies",
    description: "List every policy module installed on the server.",
    method: "GET",
    path: "/v1/policies",
    inputSchema: z.object({ pretty: prettyOption }).strict(),
    call: (c, i) => c.getPolicies({ pretty: i.pretty }),
  }),
  op({
    name: "delete_policy_module",
    description: "Remove an existing policy module from the server.",
    method: "DELETE",
    path: "/v1/policies/{id}",
    inputSchema: z.object({ id: policyId, pretty: prettyOption }).strict(),
    call: (c, i) => c.deletePolicyModule(i.id, { pretty: i.pretty }),
  }),
  op({
    name: "get_policy_module",
    description: "Return the details of a single policy module.",
    method: "GET",
    path: "/v1/policies/{id}",
    inputSchema: z.object({ id: policyId, pretty: prettyOption }).strict(),
    call: (c, i) => c.getPolicyModule(i.id, { pretty: i.pretty }),
  }),
  op({
    name: "put_policy_module",
    description: "Create or replace a policy module with the supplied Rego source.",
    method: "PUT",
    path: "/v1/policies/{id}",
    inputSchema: z
      .object({
        id: policyId,
        module: z.string().min(1).describe("The Rego source of the policy module"),
        pretty: prettyOption,
        metrics: metricsOption,
      })
      .strict(),
    call: (c, i) => c.putPolicyModule(i.id, i.module, { pretty: i.pretty, metrics: i.metrics }),
  }),
  op({
    name: "get_query",
    description: "Execute an ad-hoc query with a URL-encoded query string.",
    method: "GET",
    path: "/v1/query",
    inputSchema: z
      .object({
        q: z.string().min(1).describe("The ad-hoc query to execute"),
        pretty: prettyOption,
        explain: explainOption,
        metrics: metricsOption,
      })
      .strict(),
    call: (c, i) => c.getQuery(i.q, { pretty: i.pretty, explain: i.explain, metrics: i.metrics }),
  }),
  op({
    name: "post_query",
    description: "Execute an ad-hoc query supplied as a JSON body.",
    method: "POST",
    path: "/v1/query",
    inputSchema: z
      .object({
        query: jsonObject.describe("The query request body"),
        pretty: prettyOption,
        explain: explainOption,
        metrics: metricsOption,
      })
      .strict(),
    call: (c, i) => c.postQuery(i.query, { pretty: i.pretty, explain: i.explain, metrics: i.metrics }),
  }),
];

/** Convenience map of tool name to tool definition. */
export const MCP_TOOLS_BY_NAME: ReadonlyMap<string, McpTool> = new Map(MCP_TOOLS.map((tool) => [tool.name, tool]));

/**
 * Invokes an MCP tool by name with untrusted arguments.
 * Throws when the tool is unknown or the arguments fail schema validation.
 */
export async function callMcpTool(name: string, args: unknown, client: OpaClient): Promise<unknown> {
  const tool = MCP_TOOLS_BY_NAME.get(name);
  if (!tool) {
    throw new Error(`Unknown MCP tool: ${name}`);
  }
  return tool.handler(args, client);
}
