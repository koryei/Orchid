import { z } from "zod";
import {
  ApiError,
  TradematicClient,
  type ClientOptions,
  type JsonObject,
  type QueryValue,
  type ResourceId,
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
export interface McpTool {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodTypeAny;
  readonly handler: (input: unknown) => Promise<McpToolResult>;
}

/** Semantic MCP server exposing every operation of the Tradematic Cloud API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

/** Normalised arguments handed from a validated tool input to the SDK. */
export interface CallInput {
  path?: Record<string, ResourceId>;
  query?: Record<string, QueryValue>;
  body?: JsonObject;
}

/** A query-string parameter declared by the OpenAPI document. */
interface QueryParam {
  readonly name: string;
  readonly type: "integer" | "string";
}

/** Declarative description of one OpenAPI operation. */
interface ToolDefinition {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly query?: readonly QueryParam[];
  readonly body?: z.ZodTypeAny;
}

const SERVER_NAME = "apisguru-apis-tradematic.com-1.0.2-swagger";
const SERVER_VERSION = "0.0.1";

const idSchema = z.union([z.number().int(), z.string().min(1)]);
const jsonObjectSchema = z.record(z.unknown());

const strategyBody = z.object({ strategy: jsonObjectSchema }).strict();
const signalBody = z.object({ signal: jsonObjectSchema }).strict();
const userBody = z.object({ user: jsonObjectSchema }).strict();
const orderBody = z.object({ order: jsonObjectSchema }).strict();
const connectionBody = z.object({ connection: jsonObjectSchema }).strict();
const startStrategyBody = z.object({ data: jsonObjectSchema }).strict();
const taskBody = z.object({ task: jsonObjectSchema }).strict();

const DEFINITIONS: readonly ToolDefinition[] = [
  {
    name: "list_autofollow_strategies",
    description: "Get autofollow strategies list (GET /autofollow/strategies).",
    method: "GET",
    path: "/autofollow/strategies",
    operationId: "listAutofollowStrategies",
  },
  {
    name: "create_autofollow_strategy",
    description: "Create new autofollow strategy (POST /autofollow/strategies).",
    method: "POST",
    path: "/autofollow/strategies",
    operationId: "createAutofollowStrategy",
    body: strategyBody,
  },
  {
    name: "get_autofollow_strategy",
    description: "Get autofollow strategy by ID (GET /autofollow/strategies/{strategyid}).",
    method: "GET",
    path: "/autofollow/strategies/{strategyid}",
    operationId: "getAutofollowStrategy",
  },
  {
    name: "update_autofollow_strategy",
    description: "Update autofollow strategy (PUT /autofollow/strategies/{strategyid}).",
    method: "PUT",
    path: "/autofollow/strategies/{strategyid}",
    operationId: "updateAutofollowStrategy",
    body: strategyBody,
  },
  {
    name: "update_autofollow_strategy_content",
    description:
      "Update rules for a strategy created with the strategy builder (PUT /autofollow/strategies/{strategyid}/content).",
    method: "PUT",
    path: "/autofollow/strategies/{strategyid}/content",
    operationId: "updateAutofollowStrategyContent",
    body: strategyBody,
  },
  {
    name: "list_autofollow_strategy_positions",
    description: "Get positions for a strategy (GET /autofollow/strategies/{strategyid}/positions).",
    method: "GET",
    path: "/autofollow/strategies/{strategyid}/positions",
    operationId: "listAutofollowStrategyPositions",
  },
  {
    name: "list_autofollow_strategy_signals",
    description: "Get trading signals for a strategy (GET /autofollow/strategies/{strategyid}/signals).",
    method: "GET",
    path: "/autofollow/strategies/{strategyid}/signals",
    operationId: "listAutofollowStrategySignals",
    query: [{ name: "count", type: "integer" }],
  },
  {
    name: "create_autofollow_strategy_signal",
    description: "Send a new signal for an autofollow strategy (POST /autofollow/strategies/{strategyid}/signals).",
    method: "POST",
    path: "/autofollow/strategies/{strategyid}/signals",
    operationId: "createAutofollowStrategySignal",
    body: signalBody,
  },
  {
    name: "list_builder_rules",
    description: "Get strategy builder rules list (GET /builder/rules).",
    method: "GET",
    path: "/builder/rules",
    operationId: "listBuilderRules",
  },
  {
    name: "get_builder_rule",
    description: "Get strategy builder rules by ID (GET /builder/rules/{ruleid}).",
    method: "GET",
    path: "/builder/rules/{ruleid}",
    operationId: "getBuilderRule",
  },
  {
    name: "list_api_keys",
    description: "Get API keys (GET /client/apikeys).",
    method: "GET",
    path: "/client/apikeys",
    operationId: "listApiKeys",
  },
  {
    name: "create_api_key",
    description: "Create new API key (POST /client/apikeys).",
    method: "POST",
    path: "/client/apikeys",
    operationId: "createApiKey",
  },
  {
    name: "delete_api_key",
    description: "Delete API key (DELETE /client/apikeys/{keyid}).",
    method: "DELETE",
    path: "/client/apikeys/{keyid}",
    operationId: "deleteApiKey",
  },
  {
    name: "list_users",
    description: "Get users list (GET /client/users).",
    method: "GET",
    path: "/client/users",
    operationId: "listUsers",
  },
  {
    name: "login_user",
    description: "Logs user into the system (POST /client/users/login).",
    method: "POST",
    path: "/client/users/login",
    operationId: "loginUser",
  },
  {
    name: "register_user",
    description: "Register a new user (POST /client/users/register).",
    method: "POST",
    path: "/client/users/register",
    operationId: "registerUser",
    body: userBody,
  },
  {
    name: "get_user",
    description: "Get user by ID (GET /client/users/{userid}).",
    method: "GET",
    path: "/client/users/{userid}",
    operationId: "getUser",
  },
  {
    name: "list_accounts",
    description: "Get trading accounts list (GET /cloud/accounts).",
    method: "GET",
    path: "/cloud/accounts",
    operationId: "listAccounts",
  },
  {
    name: "get_account",
    description: "Get trading account by ID (GET /cloud/accounts/{accountid}).",
    method: "GET",
    path: "/cloud/accounts/{accountid}",
    operationId: "getAccount",
  },
  {
    name: "close_all_positions",
    description: "Close all positions by account (POST /cloud/accounts/{accountid}/closeall).",
    method: "POST",
    path: "/cloud/accounts/{accountid}/closeall",
    operationId: "closeAllPositions",
  },
  {
    name: "list_account_orders",
    description: "Get orders list by account (GET /cloud/accounts/{accountid}/orders).",
    method: "GET",
    path: "/cloud/accounts/{accountid}/orders",
    operationId: "listAccountOrders",
  },
  {
    name: "place_account_order",
    description: "Place a new order (POST /cloud/accounts/{accountid}/orders).",
    method: "POST",
    path: "/cloud/accounts/{accountid}/orders",
    operationId: "placeAccountOrder",
    body: orderBody,
  },
  {
    name: "cancel_account_order",
    description: "Cancel an order by ID (DELETE /cloud/accounts/{accountid}/orders/{orderid}).",
    method: "DELETE",
    path: "/cloud/accounts/{accountid}/orders/{orderid}",
    operationId: "cancelAccountOrder",
  },
  {
    name: "list_account_snapshots",
    description: "Get account equity and cash snapshots (GET /cloud/accounts/{accountid}/snapshots).",
    method: "GET",
    path: "/cloud/accounts/{accountid}/snapshots",
    operationId: "listAccountSnapshots",
  },
  {
    name: "sync_account",
    description: "Synchronize an account with account active strategies (POST /cloud/accounts/{accountid}/sync).",
    method: "POST",
    path: "/cloud/accounts/{accountid}/sync",
    operationId: "syncAccount",
  },
  {
    name: "list_account_trades",
    description: "Get trades list by account (GET /cloud/accounts/{accountid}/trades).",
    method: "GET",
    path: "/cloud/accounts/{accountid}/trades",
    operationId: "listAccountTrades",
  },
  {
    name: "list_commands",
    description: "Get commands list (GET /cloud/commands).",
    method: "GET",
    path: "/cloud/commands",
    operationId: "listCommands",
  },
  {
    name: "get_command",
    description: "Get command by ID (GET /cloud/commands/{commandid}).",
    method: "GET",
    path: "/cloud/commands/{commandid}",
    operationId: "getCommand",
  },
  {
    name: "list_connections",
    description: "Get connections list (GET /cloud/connections).",
    method: "GET",
    path: "/cloud/connections",
    operationId: "listConnections",
  },
  {
    name: "create_connection",
    description: "Create a new connection (POST /cloud/connections).",
    method: "POST",
    path: "/cloud/connections",
    operationId: "createConnection",
    body: connectionBody,
  },
  {
    name: "delete_connection",
    description: "Delete connection by ID (DELETE /cloud/connections/{connectionid}).",
    method: "DELETE",
    path: "/cloud/connections/{connectionid}",
    operationId: "deleteConnection",
  },
  {
    name: "get_connection",
    description: "Get connection by ID (GET /cloud/connections/{connectionid}).",
    method: "GET",
    path: "/cloud/connections/{connectionid}",
    operationId: "getConnection",
  },
  {
    name: "update_connection",
    description: "Update existing connection (PUT /cloud/connections/{connectionid}).",
    method: "PUT",
    path: "/cloud/connections/{connectionid}",
    operationId: "updateConnection",
    body: connectionBody,
  },
  {
    name: "list_connectors",
    description: "Get available connectors list (GET /cloud/connectors).",
    method: "GET",
    path: "/cloud/connectors",
    operationId: "listConnectors",
  },
  {
    name: "get_connector",
    description: "Get connector by ID (GET /cloud/connectors/{connectorid}).",
    method: "GET",
    path: "/cloud/connectors/{connectorid}",
    operationId: "getConnector",
  },
  {
    name: "list_sessions",
    description: "Get sessions list (GET /cloud/sessions).",
    method: "GET",
    path: "/cloud/sessions",
    operationId: "listSessions",
  },
  {
    name: "get_session",
    description: "Get session by ID (GET /cloud/sessions/{sessionid}).",
    method: "GET",
    path: "/cloud/sessions/{sessionid}",
    operationId: "getSession",
  },
  {
    name: "list_cloud_strategies",
    description: "Get list of active (executing) strategies (GET /cloud/strategies).",
    method: "GET",
    path: "/cloud/strategies",
    operationId: "listCloudStrategies",
  },
  {
    name: "start_cloud_strategy",
    description: "Start a strategy execution for an account (POST /cloud/strategies/start).",
    method: "POST",
    path: "/cloud/strategies/start",
    operationId: "startCloudStrategy",
    body: startStrategyBody,
  },
  {
    name: "get_cloud_strategy",
    description: "Get active (executing) strategy by ID (GET /cloud/strategies/{strategyid}).",
    method: "GET",
    path: "/cloud/strategies/{strategyid}",
    operationId: "getCloudStrategy",
  },
  {
    name: "stop_cloud_strategy",
    description: "Stop a strategy execution by ID (POST /cloud/strategies/{strategyid}/stop).",
    method: "POST",
    path: "/cloud/strategies/{strategyid}/stop",
    operationId: "stopCloudStrategy",
  },
  {
    name: "list_markets",
    description: "Get markets list (GET /marketdata/markets).",
    method: "GET",
    path: "/marketdata/markets",
    operationId: "listMarkets",
  },
  {
    name: "get_market",
    description: "Get market by ID (GET /marketdata/markets/{marketid}).",
    method: "GET",
    path: "/marketdata/markets/{marketid}",
    operationId: "getMarket",
  },
  {
    name: "list_symbols",
    description: "Get symbols list (GET /marketdata/symbols).",
    method: "GET",
    path: "/marketdata/symbols",
    operationId: "listSymbols",
    query: [
      { name: "marketid", type: "integer" },
      { name: "filter", type: "integer" },
    ],
  },
  {
    name: "get_symbol",
    description: "Get symbol by ID (GET /marketdata/symbols/{symbolid}).",
    method: "GET",
    path: "/marketdata/symbols/{symbolid}",
    operationId: "getSymbol",
  },
  {
    name: "get_symbol_historical_data",
    description: "Get historical data for an instrument (GET /marketdata/symbols/{symbolid}/histdata).",
    method: "GET",
    path: "/marketdata/symbols/{symbolid}/histdata",
    operationId: "getSymbolHistoricalData",
    query: [
      { name: "tf", type: "integer" },
      { name: "from", type: "integer" },
      { name: "to", type: "integer" },
    ],
  },
  {
    name: "list_news",
    description: "Get news list (GET /news/news).",
    method: "GET",
    path: "/news/news",
    operationId: "listNews",
  },
  {
    name: "get_news",
    description: "Get news by ID (GET /news/news/{newsid}).",
    method: "GET",
    path: "/news/news/{newsid}",
    operationId: "getNews",
  },
  {
    name: "ping",
    description: "Ping the API (GET /ping).",
    method: "GET",
    path: "/ping",
    operationId: "ping",
  },
  {
    name: "list_tasks",
    description: "Get tasks list (GET /taskmanager/tasks).",
    method: "GET",
    path: "/taskmanager/tasks",
    operationId: "listTasks",
  },
  {
    name: "create_task",
    description: "Create a new task (POST /taskmanager/tasks).",
    method: "POST",
    path: "/taskmanager/tasks",
    operationId: "createTask",
    body: taskBody,
  },
  {
    name: "get_task",
    description: "Get task by ID (GET /taskmanager/tasks/{taskid}).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}",
    operationId: "getTask",
  },
  {
    name: "get_task_by_months",
    description: "Get backtest data for equity chart grouped by months (GET /taskmanager/tasks/{taskid}/bymonths).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/bymonths",
    operationId: "getTaskByMonths",
  },
  {
    name: "get_task_by_quarters",
    description: "Get backtest data for equity chart grouped by quarters (GET /taskmanager/tasks/{taskid}/byquarters).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/byquarters",
    operationId: "getTaskByQuarters",
  },
  {
    name: "get_task_by_years",
    description: "Get backtest data for equity chart grouped by years (GET /taskmanager/tasks/{taskid}/byyears).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/byyears",
    operationId: "getTaskByYears",
  },
  {
    name: "get_task_contribution",
    description: "Get backtest symbol contribution data (GET /taskmanager/tasks/{taskid}/contribution).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/contribution",
    operationId: "getTaskContribution",
  },
  {
    name: "get_task_drawdown",
    description: "Get data for drawdown chart (GET /taskmanager/tasks/{taskid}/drawdown).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/drawdown",
    operationId: "getTaskDrawdown",
  },
  {
    name: "get_task_equity",
    description: "Get data for equity chart (GET /taskmanager/tasks/{taskid}/equity).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/equity",
    operationId: "getTaskEquity",
  },
  {
    name: "get_task_equity_pct",
    description: "Get data for equity chart in percent (GET /taskmanager/tasks/{taskid}/equitypct).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/equitypct",
    operationId: "getTaskEquityPct",
  },
  {
    name: "get_task_equity_pct_sm",
    description: "Get spared data for equity chart in percent (GET /taskmanager/tasks/{taskid}/equitypctsm).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/equitypctsm",
    operationId: "getTaskEquityPctSm",
  },
  {
    name: "get_task_folder",
    description: "Get task result folder name (GET /taskmanager/tasks/{taskid}/folder).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/folder",
    operationId: "getTaskFolder",
  },
  {
    name: "get_task_performance",
    description: "Get backtest statistics (GET /taskmanager/tasks/{taskid}/performance).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/performance",
    operationId: "getTaskPerformance",
  },
  {
    name: "get_task_result",
    description: "Get task result (GET /taskmanager/tasks/{taskid}/result).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/result",
    operationId: "getTaskResult",
  },
  {
    name: "get_task_result_v2",
    description: "Get task result version 2 (GET /taskmanager/tasks/{taskid}/result2).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/result2",
    operationId: "getTaskResultV2",
  },
  {
    name: "get_task_status",
    description: "Get task status (GET /taskmanager/tasks/{taskid}/status).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/status",
    operationId: "getTaskStatus",
  },
  {
    name: "get_task_trades",
    description: "Get backtest trades list (GET /taskmanager/tasks/{taskid}/trades).",
    method: "GET",
    path: "/taskmanager/tasks/{taskid}/trades",
    operationId: "getTaskTrades",
  },
  {
    name: "get_time",
    description: "Get current server time (GET /time).",
    method: "GET",
    path: "/time",
    operationId: "getTime",
  },
];

function pathParameterNames(template: string): string[] {
  const names: string[] = [];
  for (const match of template.matchAll(/\{([^}]+)\}/g)) {
    const name = match[1];
    if (name !== undefined && !names.includes(name)) {
      names.push(name);
    }
  }
  return names;
}

function buildSchema(definition: ToolDefinition): z.ZodTypeAny {
  const shape: Record<string, z.ZodTypeAny> = {};
  const params = pathParameterNames(definition.path);
  if (params.length > 0) {
    const pathShape: Record<string, z.ZodTypeAny> = {};
    for (const name of params) {
      pathShape[name] = idSchema.describe(`Path parameter ${name}`);
    }
    shape.path = z.object(pathShape).strict().describe("Path parameters substituted into the URL template");
  }
  if (definition.query && definition.query.length > 0) {
    const queryShape: Record<string, z.ZodTypeAny> = {};
    for (const param of definition.query) {
      queryShape[param.name] =
        param.type === "integer"
          ? z.number().int().describe(`Query parameter ${param.name} (integer)`)
          : z.string().min(1).describe(`Query parameter ${param.name} (string)`);
    }
    shape.query = z.object(queryShape).strict().describe("Query-string parameters");
  }
  if (definition.body) {
    shape.body = definition.body.describe("JSON request body");
  }
  return z.object(shape).strict();
}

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

function asRecord(value: unknown): Record<string, unknown> | undefined {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  return undefined;
}

function toCallInput(data: unknown): CallInput {
  const source = asRecord(data) ?? {};
  const out: CallInput = {};
  const path = asRecord(source.path);
  if (path) {
    const params: Record<string, ResourceId> = {};
    for (const [key, value] of Object.entries(path)) {
      if (typeof value === "number" || typeof value === "string") {
        params[key] = value;
      }
    }
    out.path = params;
  }
  const query = asRecord(source.query);
  if (query) {
    const params: Record<string, QueryValue> = {};
    for (const [key, value] of Object.entries(query)) {
      if (typeof value === "number" || typeof value === "string" || typeof value === "boolean") {
        params[key] = value;
      }
    }
    out.query = params;
  }
  const body = asRecord(source.body);
  if (body) {
    out.body = body as JsonObject;
  }
  return out;
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: TradematicClient): readonly McpTool[] {
  return DEFINITIONS.map((definition) => {
    const inputSchema = buildSchema(definition);
    return {
      name: definition.name,
      description: definition.description,
      method: definition.method,
      path: definition.path,
      operationId: definition.operationId,
      inputSchema,
      handler: async (input: unknown): Promise<McpToolResult> => {
        const parsed = inputSchema.safeParse(input);
        if (!parsed.success) {
          return errorResult(new Error(parsed.error.message));
        }
        try {
          const call = toCallInput(parsed.data);
          return textResult(await client.callEndpoint(definition.method, definition.path, call));
        } catch (error) {
          return errorResult(error);
        }
      },
    };
  });
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: TradematicClient): McpServer {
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
export const MCP_TOOLS: readonly McpTool[] = createMcpTools(new TradematicClient());

/** Default semantic MCP server instance. */
export const MCP_SERVER: McpServer = createMcpServer(new TradematicClient());

export type { ClientOptions };
