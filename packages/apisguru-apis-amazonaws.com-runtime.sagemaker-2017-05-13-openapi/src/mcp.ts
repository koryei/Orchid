/**
 * Semantic MCP server for Amazon SageMaker Runtime (2017-05-13).
 *
 * Every OpenAPI operation is exposed as exactly one MCP tool with a strict
 * Zod input schema and an executable handler wired to the zero-dependency SDK
 * client.
 */
import { z } from "zod";
import {
  SageMakerRuntimeClient,
  type InvokeEndpointAsyncRequest,
  type InvokeEndpointRequest,
  type JsonObject,
} from "./client";

const endpointNameSchema = z
  .string()
  .min(1)
  .max(63)
  .regex(/^[a-zA-Z0-9](-*[a-zA-Z0-9])*$/, "must be an alphanumeric SageMaker endpoint name")
  .describe("Name of the deployed endpoint, at most 63 characters.");

const mimeSchema = z
  .string()
  .max(1024)
  .describe('MIME type, for example "application/json" or "text/csv".');

const customAttributesSchema = z
  .string()
  .max(1024)
  .describe(
    "Opaque metadata forwarded verbatim to the model; at most 1024 visible US-ASCII characters."
  );

const inferenceIdSchema = z
  .string()
  .min(1)
  .max(64)
  .describe("Identifier for the inference request; SageMaker generates one when omitted.");

const inputLocationSchema = z
  .string()
  .min(1)
  .max(1024)
  .regex(/^(https|s3):\/\/([^/]+)\/?(.*)$/, 'must be an "s3://" or "https://" URI')
  .describe("Amazon S3 URI where the asynchronous request payload is stored.");

/** One semantic MCP tool backed by exactly one OpenAPI operation. */
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown, client?: SageMakerRuntimeClient) => Promise<unknown>;
}

interface ToolSpec<S extends z.ZodTypeAny> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly inputSchema: S;
  readonly handler: (input: z.infer<S>, client: SageMakerRuntimeClient) => Promise<unknown>;
}

let sharedClient: SageMakerRuntimeClient | null = null;

/** Lazily created default client used when a handler gets no explicit one. */
export function getSharedClient(): SageMakerRuntimeClient {
  if (sharedClient === null) {
    sharedClient = new SageMakerRuntimeClient();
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
    handler: (input: unknown, client?: SageMakerRuntimeClient): Promise<unknown> => {
      const parsed = spec.inputSchema.parse(input) as z.infer<S>;
      return spec.handler(parsed, client ?? getSharedClient());
    },
  };
}

/** Every MCP tool exposed by this server, one per OpenAPI operation. */
export const MCP_TOOLS: McpTool[] = [
  defineTool({
    name: "InvokeEndpoint",
    description:
      "Invokes a deployed SageMaker endpoint synchronously and returns the model inference body plus any custom attributes.",
    method: "POST",
    path: "/endpoints/{EndpointName}/invocations",
    inputSchema: z.object({
      EndpointName: endpointNameSchema,
      Body: z
        .string()
        .max(6291456)
        .describe("Input data in the format declared by ContentType; at most 6 MiB."),
      ContentType: mimeSchema.optional(),
      Accept: mimeSchema.optional(),
      CustomAttributes: customAttributesSchema.optional(),
      TargetModel: z
        .string()
        .min(1)
        .max(1024)
        .describe("Model to request when invoking a multi-model endpoint.")
        .optional(),
      TargetVariant: endpointNameSchema
        .describe("Production variant to send the request to for A/B testing.")
        .optional(),
      TargetContainerHostname: endpointNameSchema
        .describe("Hostname of the container to invoke when direct invocation is configured.")
        .optional(),
      InferenceId: inferenceIdSchema.optional(),
      EnableExplanations: z
        .string()
        .min(1)
        .max(64)
        .describe("JMESPath expression overriding the Clarify explainer configuration.")
        .optional(),
    }),
    handler: (input, client) => client.invokeEndpoint(input as InvokeEndpointRequest),
  }),
  defineTool({
    name: "InvokeEndpointAsync",
    description:
      "Queues an asynchronous inference request whose payload lives in Amazon S3 and returns the inference identifier.",
    method: "POST",
    path: "/endpoints/{EndpointName}/async-invocations#X-Amzn-SageMaker-InputLocation",
    inputSchema: z.object({
      EndpointName: endpointNameSchema,
      InputLocation: inputLocationSchema,
      ContentType: mimeSchema.optional(),
      Accept: mimeSchema.optional(),
      CustomAttributes: customAttributesSchema.optional(),
      InferenceId: inferenceIdSchema.optional(),
      RequestTTLSeconds: z
        .number()
        .int()
        .min(60)
        .max(21600)
        .describe("Maximum age in seconds a queued request may reach before expiring.")
        .optional(),
      InvocationTimeoutSeconds: z
        .number()
        .int()
        .min(1)
        .max(3600)
        .describe("Maximum processing time in seconds before the request expires.")
        .optional(),
    }),
    handler: (input, client) =>
      client.invokeEndpointAsync(input as InvokeEndpointAsyncRequest),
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
  client?: SageMakerRuntimeClient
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
