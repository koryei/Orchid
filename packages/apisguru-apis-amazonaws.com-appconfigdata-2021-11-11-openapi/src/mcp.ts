import { z } from "zod";
import {
  ApiError,
  AppConfigDataClient,
  type ClientOptions,
  type GetLatestConfigurationResponse,
  type StartConfigurationSessionResponse,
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

/** Semantic MCP server exposing every operation of the AppConfig Data Service. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-amazonaws.com-appconfigdata-2021-11-11-openapi";
const SERVER_VERSION = "2021-11-11";

const configurationTokenSchema = z
  .string()
  .min(1)
  .max(8192)
  .regex(/^\S+$/)
  .describe("Token describing the current state of the configuration session");

const getLatestConfigurationSchema = z
  .object({
    configurationToken: configurationTokenSchema,
  })
  .strict();

const startConfigurationSessionSchema = z
  .object({
    ApplicationIdentifier: z
      .string()
      .min(1)
      .max(128)
      .describe("The application ID or the application name"),
    EnvironmentIdentifier: z
      .string()
      .min(1)
      .max(128)
      .describe("The environment ID or the environment name"),
    ConfigurationProfileIdentifier: z
      .string()
      .min(1)
      .max(128)
      .describe("The configuration profile ID or the configuration profile name"),
    RequiredMinimumPollIntervalInSeconds: z
      .number()
      .int()
      .min(15)
      .max(86400)
      .optional()
      .describe("Minimum number of seconds between GetLatestConfiguration calls for this session"),
  })
  .strict();

function textResult(data: unknown): McpToolResult {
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
export function createMcpTools(client: AppConfigDataClient): readonly McpTool[] {
  return [
    {
      name: "get_latest_configuration",
      description:
        "Retrieve the latest deployed configuration for a session via GET /configuration, returning the configuration payload, the next poll token and the next poll interval.",
      method: "GET",
      path: "/configuration#configuration_token",
      operationId: "GetLatestConfiguration",
      inputSchema: getLatestConfigurationSchema,
      handler: (input) =>
        run(
          getLatestConfigurationSchema,
          input,
          async (parsed): Promise<GetLatestConfigurationResponse> =>
            client.getLatestConfiguration({ configurationToken: parsed.configurationToken })
        ),
    },
    {
      name: "start_configuration_session",
      description:
        "Start a configuration session via POST /configurationsessions and return the initial configuration token used by the first GetLatestConfiguration call.",
      method: "POST",
      path: "/configurationsessions",
      operationId: "StartConfigurationSession",
      inputSchema: startConfigurationSessionSchema,
      handler: (input) =>
        run(
          startConfigurationSessionSchema,
          input,
          async (parsed): Promise<StartConfigurationSessionResponse> =>
            client.startConfigurationSession({
              ApplicationIdentifier: parsed.ApplicationIdentifier,
              EnvironmentIdentifier: parsed.EnvironmentIdentifier,
              ConfigurationProfileIdentifier: parsed.ConfigurationProfileIdentifier,
              ...(parsed.RequiredMinimumPollIntervalInSeconds === undefined
                ? {}
                : {
                    RequiredMinimumPollIntervalInSeconds:
                      parsed.RequiredMinimumPollIntervalInSeconds,
                  }),
            })
        ),
    },
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: AppConfigDataClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new AppConfigDataClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new AppConfigDataClient());

export type { ClientOptions };
