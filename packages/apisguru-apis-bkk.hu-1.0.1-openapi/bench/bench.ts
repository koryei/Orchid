/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Runs at least 10000 real dispatches (URL building + query serialisation +
 * MCP schema validation + handler execution) against an in-memory fetch, then
 * prints a single JSON line: {"opsPerSec": N, "iterations": M}.
 */
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer } from "../src/mcp";

const MIN_ITERATIONS = 10_000;
const WARMUP = 500;

const payload = JSON.stringify({ code: 200, status: "OK", text: "OK", version: 3, data: { class: "entry" } });

const memoryFetch: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: memoryFetch, apiKey: "bench-key" });
const server = createMcpServer(client);

const toolNames = MCP_TOOLS.map((tool) => tool.name);

const toolInputs: Record<string, Record<string, unknown>> = {
  search_alerts: { dialect: "otp", query: "BKK" },
  get_arrivals_and_departures_for_location: { dialect: "otp", lat: 47.5, lon: 19.05, radius: 500 },
  get_arrivals_and_departures_for_stop: { dialect: "otp", stopId: ["BKK_F01081"] },
  get_bicycle_rental_stations: { dialect: "otp" },
  booking_redirect: { dialect: "otp", tripId: "BKK_ADF5443" },
  get_metadata: { dialect: "otp", time: 1644829176 },
  get_multi_route_details: { dialect: "otp", routeId: ["BKK_3040"] },
  search_for_onboard_depart_vehicles: {
    dialect: "otp",
    positions: [{ lat: 47.497313, lon: 19.064683, timestamp: 1644829176 }],
  },
  plan_access: { dialect: "otp", fromPlace: "A::47.5,19.05", toPlace: "B::47.51,19.06", mode: ["WALK"] },
  plan_trip: { dialect: "otp", fromPlace: "A::47.5,19.05", toPlace: "B::47.51,19.06", mode: ["TRANSIT"] },
  get_references: { dialect: "otp", routeId: ["BKK_3040"] },
  get_route_details: { dialect: "otp", routeId: "BKK_3040" },
  get_route_details_for_stop: { dialect: "otp", stopId: "BKK_F01081" },
  get_schedule_for_stop: { dialect: "otp", stopId: ["BKK_F01081"] },
  search: { dialect: "otp", query: "Váci" },
  get_statistics: { dialect: "otp" },
  get_stops_for_location: { dialect: "otp", lat: 47.5, lon: 19.05 },
  get_ticketing_data: { dialect: "otp", full: true },
  get_trip_details: { dialect: "otp", tripId: "BKK_ADF5443" },
  get_vehicle_for_trip: { dialect: "otp", tripId: ["BKK_ADF5443"] },
  get_vehicles_for_location: { dialect: "otp", lat: 47.5, lon: 19.05 },
  get_vehicles_for_route: { dialect: "otp", routeId: ["BKK_3040"] },
  get_vehicles_for_stop: { dialect: "otp", stopId: "BKK_F01081" },
};

const template = "/{dialect}/api/where/statistics";

async function dispatch(index: number): Promise<void> {
  const endpoint = SDK_ENDPOINTS[index % SDK_ENDPOINTS.length];
  if (!endpoint) {
    throw new Error("empty endpoint table");
  }
  client.buildUrl(endpoint.path, { dialect: index % 2 === 0 ? "otp" : "mobile" }, {
    version: "3",
    appVersion: "bench",
    key: "bench-key",
    includeReferences: ["routes", "stops"],
  });
  const toolName = toolNames[index % toolNames.length];
  if (toolName) {
    const input = toolInputs[toolName] ?? { dialect: "otp" };
    const result = await server.callTool(toolName, input);
    if (result.isError === true) {
      throw new Error(`tool ${toolName} failed: ${result.content[0]?.text ?? ""}`);
    }
  }
  if (index % 97 === 0) {
    await client.getStatistics({ dialect: "otp", appVersion: "bench" });
  }
  client.buildUrl(template, { dialect: "otp" }, { key: "bench-key" });
}

async function main(): Promise<void> {
  for (let index = 0; index < WARMUP; index += 1) {
    await dispatch(index);
  }
  const iterations = MIN_ITERATIONS;
  const started = performance.now();
  for (let index = 0; index < iterations; index += 1) {
    await dispatch(index);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((iterations / Math.max(elapsedMs, 0.001)) * 1000);
  console.log(JSON.stringify({ opsPerSec, iterations }));
}

await main();
