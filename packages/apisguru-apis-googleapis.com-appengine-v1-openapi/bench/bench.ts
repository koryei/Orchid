/**
 * Deterministic dispatch benchmark: real SDK client calls and real MCP tool
 * handlers over an in-process mock fetch, then a JSON metrics line.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";

const ITERATIONS = 12_000;

const mockFetch: FetchLike = async () => new Response('{"ok":true}', { status: 200 });

const client = new OrchidClient({ fetch: mockFetch, maxRetries: 0 });
const tools = createMcpTools(client);
const appsGetTool = tools.find((entry) => entry.name === "appengine_apps_get");
const servicesListTool = tools.find((entry) => entry.name === "appengine_apps_services_list");

if (!appsGetTool || !servicesListTool) {
  throw new Error("benchmark tools missing");
}

let checksum = 0;
const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  const url = client.buildUrl("/v1/apps/{appsId}/services/{servicesId}", {
    appsId: `app-${index % 17}`,
    servicesId: "default",
  }, { pageSize: index % 50, pageToken: index % 7 === 0 ? "next" : undefined });
  checksum += url.pathname.length + index;
  const result = await appsGetTool.handler({ appsId: `app-${index % 13}` });
  checksum += result.content.length;
  const listed = await servicesListTool.handler({ appsId: "app", pageSize: index % 25 });
  checksum += listed.content.length;
}
const elapsedMs = performance.now() - started;
const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

if (checksum <= 0) {
  throw new Error("benchmark produced no work");
}

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
