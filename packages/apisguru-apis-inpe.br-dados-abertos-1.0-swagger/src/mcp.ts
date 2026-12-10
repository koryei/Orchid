import { z } from "zod";
import { ApiError, OrchidClient, type ClientOptions } from "./client";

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

/** Semantic MCP server exposing every operation of the INPE Dados Abertos API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-inpe.br-dados-abertos-1.0-swagger";
const SERVER_VERSION = "0.0.1";

const paisIdFilter = z
  .array(z.number().int())
  .optional()
  .describe("Código(s) do país para filtrar o resultado; consulte /auxiliar/paises");

const estadoIdFilter = z
  .array(z.number().int())
  .optional()
  .describe("Código(s) do estado para filtrar o resultado; consulte /auxiliar/estados");

const estadosSchema = z.object({ pais_id: paisIdFilter }).strict();

const municipiosSchema = z
  .object({
    pais_id: z.number().int().describe("Código do país (obrigatório); consulte /auxiliar/paises"),
    estado_id: estadoIdFilter,
  })
  .strict();

const paisesSchema = z.object({}).strict();

const satelitesSchema = z.object({}).strict();

const focoFilterShape = {
  pais_id: z.number().int().optional().describe("Código do país para filtrar; consulte /auxiliar/paises"),
  estado_id: z.number().int().optional().describe("Código do estado para filtrar; consulte /auxiliar/estados"),
  municipio_id: z
    .number()
    .int()
    .optional()
    .describe("Código do município para filtrar; consulte /auxiliar/municipios"),
  satelite: z
    .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
    .optional()
    .describe("Nome do satélite para filtrar; consulte /auxiliar/satelites"),
};

const focosSchema = z
  .object({
    ...focoFilterShape,
    fields: z
      .string()
      .min(1)
      .optional()
      .describe("Máscara opcional de campos enviada no cabeçalho X-Fields"),
  })
  .strict();

const focosCountSchema = z.object(focoFilterShape).strict();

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
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    {
      name: "get_estados",
      description:
        "Retorna os estados usados na filtragem de focos de calor, opcionalmente filtrando por país (GET /auxiliar/estados).",
      method: "GET",
      path: "/auxiliar/estados",
      operationId: "get_estados_auxiliar_resource",
      inputSchema: estadosSchema,
      handler: (input) =>
        run(estadosSchema, input, async (parsed) => client.getEstados({ pais_id: parsed.pais_id })),
    },
    {
      name: "get_municipios",
      description:
        "Retorna os municípios usados na filtragem de focos de calor por país e, opcionalmente, por estados (GET /auxiliar/municipios).",
      method: "GET",
      path: "/auxiliar/municipios",
      operationId: "get_municipios_auxiliar_resource",
      inputSchema: municipiosSchema,
      handler: (input) =>
        run(municipiosSchema, input, async (parsed) =>
          client.getMunicipios({ pais_id: parsed.pais_id, estado_id: parsed.estado_id })
        ),
    },
    {
      name: "get_paises",
      description: "Retorna os países usados na filtragem de focos de calor (GET /auxiliar/paises).",
      method: "GET",
      path: "/auxiliar/paises",
      operationId: "get_paises_auxiliar_resource",
      inputSchema: paisesSchema,
      handler: (input) => run(paisesSchema, input, async () => client.getPaises()),
    },
    {
      name: "get_satelites",
      description: "Retorna os satélites usados na filtragem de focos de calor (GET /auxiliar/satelites).",
      method: "GET",
      path: "/auxiliar/satelites",
      operationId: "get_satelite_auxiliar_resource",
      inputSchema: satelitesSchema,
      handler: (input) => run(satelitesSchema, input, async () => client.getSatelites()),
    },
    {
      name: "get_focos",
      description:
        "Retorna os focos de calor detectados nas últimas 24 horas por todos os satélites, com filtros opcionais (GET /focos/).",
      method: "GET",
      path: "/focos/",
      operationId: "get_focos_resource",
      inputSchema: focosSchema,
      handler: (input) =>
        run(focosSchema, input, async (parsed) =>
          client.getFocos({
            pais_id: parsed.pais_id,
            estado_id: parsed.estado_id,
            municipio_id: parsed.municipio_id,
            satelite: parsed.satelite,
            fields: parsed.fields,
          })
        ),
    },
    {
      name: "get_focos_count",
      description: "Retorna a contagem dos focos de calor com os mesmos filtros de /focos/ (GET /focos/count).",
      method: "GET",
      path: "/focos/count",
      operationId: "get_focos_count_resource",
      inputSchema: focosCountSchema,
      handler: (input) =>
        run(focosCountSchema, input, async (parsed) =>
          client.getFocosCount({
            pais_id: parsed.pais_id,
            estado_id: parsed.estado_id,
            municipio_id: parsed.municipio_id,
            satelite: parsed.satelite,
          })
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
