import { OrchidClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools } from "../src/mcp";

const ITERATIONS = 20_000;

const ME = {
  id: "RGV2aWNlMDAwMDAwMDAwMZ",
  email: "admin@example.com",
  name: "Admin",
  locale: "fr-FR",
};

const PAYLOADS: Readonly<Record<string, unknown>> = {
  "/me": ME,
  "/places": [{ id: "place-1", name: "Home" }],
  "/auth/refresh": {
    accessToken: "access",
    refreshToken: "refresh",
    accessTokenExpires: "2030-01-01T00:00:00Z",
    refreshTokenExpires: "2030-01-02T00:00:00Z",
  },
};

const fetchImpl: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const payload = PAYLOADS[url.pathname] ?? { ok: true };
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new OrchidClient({ fetch: fetchImpl, accessToken: "bench-token", maxRetries: 0 });
const tools = createMcpTools(client);
const server = createMcpServer(client);

const meTool = tools.find((tool) => tool.name === "me_get");
const placesTool = tools.find((tool) => tool.name === "places_get");
const devicesTool = tools.find((tool) => tool.name === "place_devices");
const refreshTool = tools.find((tool) => tool.name === "auth_refresh");
if (!meTool || !placesTool || !devicesTool || !refreshTool) {
  throw new Error("benchmark requires the me_get, places_get, place_devices and auth_refresh tools");
}

const refreshBody = { refreshToken: "refresh", appId: "bench-app" };

/** One dispatch cycle: SDK calls plus MCP tool invocations. */
async function dispatch(index: number): Promise<void> {
  await client.me();
  if (index % 2 === 0) {
    await client.places({ embedMetadata: ["color"] });
  } else {
    await client.deviceTags("device-1");
  }
  await meTool.handler({});
  await placesTool.handler({ path: { placeId: "place-1" }, query: { embedMetadata: ["color"] } });
  await devicesTool.handler({ path: { placeId: "place-1" }, query: { devices: "mint" } });
  await refreshTool.handler({ body: refreshBody });
}

async function warmup(): Promise<void> {
  for (let i = 0; i < 50; i += 1) {
    await dispatch(i);
  }
}

async function run(): Promise<void> {
  await warmup();
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  const toolCount = MCP_TOOLS.length;
  const serverToolCount = server.listTools().length;
  if (toolCount !== serverToolCount) {
    throw new Error("MCP catalogue mismatch between MCP_TOOLS and the server");
  }
  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await run();
