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

/** Semantic MCP server exposing every operation of the SpaceTraders API. */
export interface McpServer {
  readonly name: string;
  readonly version: string;
  readonly tools: readonly McpTool[];
  listTools(): readonly { name: string; description: string; inputSchema: z.ZodTypeAny }[];
  callTool(name: string, input: unknown): Promise<McpToolResult>;
}

const SERVER_NAME = "apisguru-apis-spacetraders.io-2.0.0-openapi";
const SERVER_VERSION = "2.0.0";

const pageSchema = z
  .object({
    page: z.number().int().min(1).optional().describe("What entry offset to request"),
    limit: z.number().int().min(1).max(20).optional().describe("How many entries to return per page"),
  })
  .strict();

const emptySchema = z.object({}).strict();

const factionSymbolSchema = z
  .object({ factionSymbol: z.string().min(1).describe("The faction symbol") })
  .strict();

const contractIdSchema = z
  .object({ contractId: z.string().min(1).describe("The contract ID") })
  .strict();

const shipSchema = z
  .object({ shipSymbol: z.string().min(1).describe("The ship symbol") })
  .strict();

const systemSchema = z
  .object({ systemSymbol: z.string().min(1).describe("The system symbol") })
  .strict();

const waypointSchema = z
  .object({
    systemSymbol: z.string().min(1).describe("The system symbol"),
    waypointSymbol: z.string().min(1).describe("The waypoint symbol"),
  })
  .strict();

const surveySchema = z
  .object({
    signature: z.string().min(1),
    symbol: z.string().min(1),
    deposits: z.array(z.object({ symbol: z.string() })),
    expiration: z.string(),
    size: z.enum(["SMALL", "MODERATE", "LARGE"]),
  })
  .strict();

const tradeSchema = z.object({ symbol: z.string().min(1), units: z.number().int() }).strict();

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
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    return errorResult(new Error(parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ")));
  }
  try {
    return textResult(await execute(parsed.data));
  } catch (error) {
    return errorResult(error);
  }
}

function defineTool<Schema extends z.ZodTypeAny>(
  meta: { name: string; description: string; method: string; path: string; operationId: string },
  schema: Schema,
  execute: (parsed: z.infer<Schema>) => Promise<unknown>
): McpTool<Schema> {
  return {
    ...meta,
    inputSchema: schema,
    handler: (input: unknown) => run(schema, input, execute),
  };
}

/** Build the MCP tool catalogue bound to a specific SDK client. */
export function createMcpTools(client: OrchidClient): readonly McpTool[] {
  return [
    defineTool(
      {
        name: "get_factions",
        description: "List all discovered factions in the game from GET /factions.",
        method: "GET",
        path: "/factions",
        operationId: "get-factions",
      },
      pageSchema,
      (parsed) => client.getFactions(parsed)
    ),
    defineTool(
      {
        name: "get_faction",
        description: "View the details of a single faction from GET /factions/{factionSymbol}.",
        method: "GET",
        path: "/factions/{factionSymbol}",
        operationId: "get-faction",
      },
      factionSymbolSchema,
      (parsed) => client.getFaction(parsed.factionSymbol)
    ),
    defineTool(
      {
        name: "get_my_agent",
        description: "Fetch your agent's details from GET /my/agent.",
        method: "GET",
        path: "/my/agent",
        operationId: "get-my-agent",
      },
      emptySchema,
      () => client.getMyAgent()
    ),
    defineTool(
      {
        name: "get_contracts",
        description: "List all of your contracts from GET /my/contracts.",
        method: "GET",
        path: "/my/contracts",
        operationId: "get-contracts",
      },
      pageSchema,
      (parsed) => client.getContracts(parsed)
    ),
    defineTool(
      {
        name: "get_contract",
        description: "Get the details of a contract by ID from GET /my/contracts/{contractId}.",
        method: "GET",
        path: "/my/contracts/{contractId}",
        operationId: "get-contract",
      },
      contractIdSchema,
      (parsed) => client.getContract(parsed.contractId)
    ),
    defineTool(
      {
        name: "accept_contract",
        description: "Accept a contract from POST /my/contracts/{contractId}/accept.",
        method: "POST",
        path: "/my/contracts/{contractId}/accept",
        operationId: "accept-contract",
      },
      contractIdSchema,
      (parsed) => client.acceptContract(parsed.contractId)
    ),
    defineTool(
      {
        name: "deliver_contract",
        description: "Deliver cargo on a given contract from POST /my/contracts/{contractId}/deliver.",
        method: "POST",
        path: "/my/contracts/{contractId}/deliver",
        operationId: "deliver-contract",
      },
      z
        .object({
          contractId: z.string().min(1).describe("The ID of the contract"),
          shipSymbol: z.string().min(1).describe("The ship delivering the cargo"),
          tradeSymbol: z.string().min(1).describe("The trade good being delivered"),
          units: z.number().int().describe("The number of units delivered"),
        })
        .strict(),
      (parsed) =>
        client.deliverContract(parsed.contractId, {
          shipSymbol: parsed.shipSymbol,
          tradeSymbol: parsed.tradeSymbol,
          units: parsed.units,
        })
    ),
    defineTool(
      {
        name: "fulfill_contract",
        description: "Fulfill a contract from POST /my/contracts/{contractId}/fulfill.",
        method: "POST",
        path: "/my/contracts/{contractId}/fulfill",
        operationId: "fulfill-contract",
      },
      contractIdSchema,
      (parsed) => client.fulfillContract(parsed.contractId)
    ),
    defineTool(
      {
        name: "get_my_ships",
        description: "Retrieve all of your ships from GET /my/ships.",
        method: "GET",
        path: "/my/ships",
        operationId: "get-my-ships",
      },
      pageSchema,
      (parsed) => client.getMyShips(parsed)
    ),
    defineTool(
      {
        name: "purchase_ship",
        description: "Purchase a ship at a shipyard waypoint from POST /my/ships.",
        method: "POST",
        path: "/my/ships",
        operationId: "purchase-ship",
      },
      z
        .object({
          shipType: z.string().min(1).describe("The type of ship to purchase"),
          waypointSymbol: z.string().min(1).describe("The symbol of the waypoint you want to purchase the ship at"),
        })
        .strict(),
      (parsed) => client.purchaseShip({ shipType: parsed.shipType, waypointSymbol: parsed.waypointSymbol })
    ),
    defineTool(
      {
        name: "get_my_ship",
        description: "Retrieve the details of one of your ships from GET /my/ships/{shipSymbol}.",
        method: "GET",
        path: "/my/ships/{shipSymbol}",
        operationId: "get-my-ship",
      },
      shipSchema,
      (parsed) => client.getMyShip(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "get_my_ship_cargo",
        description: "Retrieve the cargo of your ship from GET /my/ships/{shipSymbol}/cargo.",
        method: "GET",
        path: "/my/ships/{shipSymbol}/cargo",
        operationId: "get-my-ship-cargo",
      },
      shipSchema,
      (parsed) => client.getMyShipCargo(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "create_chart",
        description: "Command a ship to chart the current waypoint from POST /my/ships/{shipSymbol}/chart.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/chart",
        operationId: "create-chart",
      },
      shipSchema,
      (parsed) => client.createChart(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "get_ship_cooldown",
        description: "Retrieve the reactor cooldown of a ship from GET /my/ships/{shipSymbol}/cooldown.",
        method: "GET",
        path: "/my/ships/{shipSymbol}/cooldown",
        operationId: "get-ship-cooldown",
      },
      shipSchema,
      (parsed) => client.getShipCooldown(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "dock_ship",
        description: "Dock your ship at its current location from POST /my/ships/{shipSymbol}/dock.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/dock",
        operationId: "dock-ship",
      },
      shipSchema,
      (parsed) => client.dockShip(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "extract_resources",
        description: "Extract resources from the waypoint into your ship from POST /my/ships/{shipSymbol}/extract.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/extract",
        operationId: "extract-resources",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          survey: surveySchema.optional().describe("Optional survey to target specific yields"),
        })
        .strict(),
      (parsed) => client.extractResources(parsed.shipSymbol, parsed.survey ? { survey: parsed.survey } : {})
    ),
    defineTool(
      {
        name: "jettison",
        description: "Jettison cargo from your ship's cargo hold from POST /my/ships/{shipSymbol}/jettison.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/jettison",
        operationId: "jettison",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          symbol: z.string().min(1).describe("The trade symbol to jettison"),
          units: z.number().int().min(1).describe("The number of units to jettison"),
        })
        .strict(),
      (parsed) => client.jettison(parsed.shipSymbol, { symbol: parsed.symbol, units: parsed.units })
    ),
    defineTool(
      {
        name: "jump_ship",
        description: "Jump your ship instantly to a target system from POST /my/ships/{shipSymbol}/jump.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/jump",
        operationId: "jump-ship",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          systemSymbol: z.string().min(1).describe("The system symbol to jump to"),
        })
        .strict(),
      (parsed) => client.jumpShip(parsed.shipSymbol, { systemSymbol: parsed.systemSymbol })
    ),
    defineTool(
      {
        name: "get_ship_nav",
        description: "Get the current nav status of a ship from GET /my/ships/{shipSymbol}/nav.",
        method: "GET",
        path: "/my/ships/{shipSymbol}/nav",
        operationId: "get-ship-nav",
      },
      shipSchema,
      (parsed) => client.getShipNav(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "patch_ship_nav",
        description: "Update the nav data of a ship, such as the flight mode, from PATCH /my/ships/{shipSymbol}/nav.",
        method: "PATCH",
        path: "/my/ships/{shipSymbol}/nav",
        operationId: "patch-ship-nav",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          flightMode: z.enum(["DRIFT", "STEALTH", "CRUISE", "BURN"]).optional().describe("The ship's speed between waypoints"),
        })
        .strict(),
      (parsed) => client.patchShipNav(parsed.shipSymbol, parsed.flightMode ? { flightMode: parsed.flightMode } : {})
    ),
    defineTool(
      {
        name: "navigate_ship",
        description: "Navigate to a target waypoint within the same system from POST /my/ships/{shipSymbol}/navigate.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/navigate",
        operationId: "navigate-ship",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          waypointSymbol: z.string().min(1).describe("The target destination"),
        })
        .strict(),
      (parsed) => client.navigateShip(parsed.shipSymbol, { waypointSymbol: parsed.waypointSymbol })
    ),
    defineTool(
      {
        name: "orbit_ship",
        description: "Move your ship into orbit at its current location from POST /my/ships/{shipSymbol}/orbit.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/orbit",
        operationId: "orbit-ship",
      },
      shipSchema,
      (parsed) => client.orbitShip(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "purchase_cargo",
        description: "Purchase cargo at the current market from POST /my/ships/{shipSymbol}/purchase.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/purchase",
        operationId: "purchase-cargo",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          symbol: z.string().min(1).describe("The trade symbol to purchase"),
          units: z.number().int().describe("The number of units to purchase"),
        })
        .strict(),
      (parsed) => client.purchaseCargo(parsed.shipSymbol, { symbol: parsed.symbol, units: parsed.units })
    ),
    defineTool(
      {
        name: "ship_refine",
        description: "Refine raw materials on your ship from POST /my/ships/{shipSymbol}/refine.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/refine",
        operationId: "ship-refine",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          produce: z
            .enum(["IRON", "COPPER", "SILVER", "GOLD", "ALUMINUM", "PLATINUM", "URANITE", "MERITIUM", "FUEL"])
            .describe("The material to refine"),
        })
        .strict(),
      (parsed) => client.shipRefine(parsed.shipSymbol, { produce: parsed.produce })
    ),
    defineTool(
      {
        name: "refuel_ship",
        description: "Refuel your ship from the local market from POST /my/ships/{shipSymbol}/refuel.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/refuel",
        operationId: "refuel-ship",
      },
      shipSchema,
      (parsed) => client.refuelShip(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "create_ship_ship_scan",
        description: "Scan for nearby ships from POST /my/ships/{shipSymbol}/scan/ships.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/scan/ships",
        operationId: "create-ship-ship-scan",
      },
      shipSchema,
      (parsed) => client.createShipShipScan(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "create_ship_system_scan",
        description: "Scan for nearby systems from POST /my/ships/{shipSymbol}/scan/systems.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/scan/systems",
        operationId: "create-ship-system-scan",
      },
      shipSchema,
      (parsed) => client.createShipSystemScan(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "create_ship_waypoint_scan",
        description: "Scan for nearby waypoints from POST /my/ships/{shipSymbol}/scan/waypoints.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/scan/waypoints",
        operationId: "create-ship-waypoint-scan",
      },
      shipSchema,
      (parsed) => client.createShipWaypointScan(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "sell_cargo",
        description: "Sell cargo at the current market from POST /my/ships/{shipSymbol}/sell.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/sell",
        operationId: "sell-cargo",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          symbol: z.string().min(1).describe("The trade symbol to sell"),
          units: z.number().int().describe("The number of units to sell"),
        })
        .strict(),
      (parsed) => client.sellCargo(parsed.shipSymbol, { symbol: parsed.symbol, units: parsed.units })
    ),
    defineTool(
      {
        name: "create_survey",
        description: "Survey the current waypoint for extraction yields from POST /my/ships/{shipSymbol}/survey.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/survey",
        operationId: "create-survey",
      },
      shipSchema,
      (parsed) => client.createSurvey(parsed.shipSymbol)
    ),
    defineTool(
      {
        name: "transfer_cargo",
        description: "Transfer cargo between ships from POST /my/ships/{shipSymbol}/transfer.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/transfer",
        operationId: "transfer-cargo",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship that sends the cargo"),
          targetShipSymbol: z.string().min(1).describe("The ship that receives the cargo"),
          tradeSymbol: z.string().min(1).describe("The trade good being transferred"),
          units: z.number().int().describe("The number of units transferred"),
        })
        .strict(),
      (parsed) =>
        client.transferCargo(parsed.shipSymbol, {
          shipSymbol: parsed.targetShipSymbol,
          tradeSymbol: parsed.tradeSymbol,
          units: parsed.units,
        })
    ),
    defineTool(
      {
        name: "warp_ship",
        description: "Warp your ship to a destination in another system from POST /my/ships/{shipSymbol}/warp.",
        method: "POST",
        path: "/my/ships/{shipSymbol}/warp",
        operationId: "warp-ship",
      },
      z
        .object({
          shipSymbol: z.string().min(1).describe("The ship symbol"),
          waypointSymbol: z.string().min(1).describe("The target destination"),
        })
        .strict(),
      (parsed) => client.warpShip(parsed.shipSymbol, { waypointSymbol: parsed.waypointSymbol })
    ),
    defineTool(
      {
        name: "register",
        description: "Create a new agent and receive its token from POST /register.",
        method: "POST",
        path: "/register",
        operationId: "register",
      },
      z
        .object({
          symbol: z.string().min(3).max(14).describe("How other agents will see your ships and information"),
          faction: z.enum(["COSMIC", "VOID", "GALACTIC", "QUANTUM", "DOMINION"]).describe("The faction you choose determines your headquarters"),
        })
        .strict(),
      (parsed) => client.register({ symbol: parsed.symbol, faction: parsed.faction })
    ),
    defineTool(
      {
        name: "get_systems",
        description: "Return a list of all systems from GET /systems.",
        method: "GET",
        path: "/systems",
        operationId: "get-systems",
      },
      pageSchema,
      (parsed) => client.getSystems(parsed)
    ),
    defineTool(
      {
        name: "get_system",
        description: "Get the details of a system from GET /systems/{systemSymbol}.",
        method: "GET",
        path: "/systems/{systemSymbol}",
        operationId: "get-system",
      },
      systemSchema,
      (parsed) => client.getSystem(parsed.systemSymbol)
    ),
    defineTool(
      {
        name: "get_system_waypoints",
        description: "Fetch all of the waypoints for a system from GET /systems/{systemSymbol}/waypoints.",
        method: "GET",
        path: "/systems/{systemSymbol}/waypoints",
        operationId: "get-system-waypoints",
      },
      z
        .object({
          systemSymbol: z.string().min(1).describe("The system symbol"),
          page: z.number().int().min(1).optional().describe("What entry offset to request"),
          limit: z.number().int().min(1).max(20).optional().describe("How many entries to return per page"),
        })
        .strict(),
      (parsed) => client.getSystemWaypoints(parsed.systemSymbol, { page: parsed.page, limit: parsed.limit })
    ),
    defineTool(
      {
        name: "get_waypoint",
        description: "View the details of a waypoint from GET /systems/{systemSymbol}/waypoints/{waypointSymbol}.",
        method: "GET",
        path: "/systems/{systemSymbol}/waypoints/{waypointSymbol}",
        operationId: "get-waypoint",
      },
      waypointSchema,
      (parsed) => client.getWaypoint(parsed.systemSymbol, parsed.waypointSymbol)
    ),
    defineTool(
      {
        name: "get_jump_gate",
        description: "Get jump gate details for a waypoint from GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/jump-gate.",
        method: "GET",
        path: "/systems/{systemSymbol}/waypoints/{waypointSymbol}/jump-gate",
        operationId: "get-jump-gate",
      },
      waypointSchema,
      (parsed) => client.getJumpGate(parsed.systemSymbol, parsed.waypointSymbol)
    ),
    defineTool(
      {
        name: "get_market",
        description: "Retrieve imports, exports and exchange data from a marketplace from GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/market.",
        method: "GET",
        path: "/systems/{systemSymbol}/waypoints/{waypointSymbol}/market",
        operationId: "get-market",
      },
      waypointSchema,
      (parsed) => client.getMarket(parsed.systemSymbol, parsed.waypointSymbol)
    ),
    defineTool(
      {
        name: "get_shipyard",
        description: "Get the shipyard for a waypoint from GET /systems/{systemSymbol}/waypoints/{waypointSymbol}/shipyard.",
        method: "GET",
        path: "/systems/{systemSymbol}/waypoints/{waypointSymbol}/shipyard",
        operationId: "get-shipyard",
      },
      waypointSchema,
      (parsed) => client.getShipyard(parsed.systemSymbol, parsed.waypointSymbol)
    ),
  ];
}

/** Build a semantic MCP server over an SDK client. */
export function createMcpServer(client: OrchidClient): McpServer {
  const tools = createMcpTools(client);
  return {
    name: SERVER_NAME,
    version: SERVER_VERSION,
    tools,
    listTools: () => tools.map((tool) => ({ name: tool.name, description: tool.description, inputSchema: tool.inputSchema })),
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
