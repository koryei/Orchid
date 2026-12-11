/**
 * Deterministic micro-benchmark for the SDK and MCP dispatch paths.
 *
 * Everything runs against an in-memory fetch double (no sockets, no files), so
 * the numbers are stable on the same host. The last stdout line is the machine
 * readable summary.
 */
import { SDK_ENDPOINTS, TrainingClient } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 12_000;

const responseFor = (path: string): Response =>
  Response.json(path.endsWith("/count") ? 3 : { id: "p1", name: "bench", ok: true });

let served = 0;

const fetchDouble = (input: string | URL | Request): Promise<Response> => {
  served += 1;
  const url = new URL(input instanceof Request ? input.url : String(input));
  return Promise.resolve(responseFor(url.pathname));
};

const client = new TrainingClient({
  baseUrl: "https://bench.local/customvision/v2.2/Training",
  apiKey: "bench-key",
  fetch: fetchDouble,
});

const server = createMcpServer(client);

/** Real SDK dispatches, one per declared endpoint, cycled. */
async function sdkDispatch(index: number): Promise<unknown> {
  switch (index % 8) {
    case 0:
      return client.getDomains();
    case 1:
      return client.getProjects();
    case 2:
      return client.getProject("p1");
    case 3:
      return client.getIterations("p1");
    case 4:
      return client.getTaggedImageCount("p1", { tagIds: ["t1"] });
    case 5:
      return client.createTag("p1", "bench");
    case 6:
      return client.deleteTag("p1", "t1");
    default:
      return client.getImageRegionProposals("p1", "img1");
  }
}

const MCP_TOOL_NAMES = [
  "get_domains",
  "get_projects",
  "get_project",
  "get_iterations",
  "get_tagged_image_count",
  "create_tag",
  "delete_tag",
  "get_image_region_proposals",
];

/** Real MCP tool dispatches through schema validation and the handler. */
async function mcpDispatch(index: number): Promise<unknown> {
  const name = MCP_TOOL_NAMES[index % MCP_TOOL_NAMES.length] ?? "get_domains";
  const input: Record<string, unknown> =
    name === "get_project" || name === "get_iterations"
      ? { projectId: "p1" }
      : name === "get_tagged_image_count"
        ? { projectId: "p1", tagIds: ["t1"] }
        : name === "create_tag"
          ? { projectId: "p1", name: "bench" }
          : name === "delete_tag"
            ? { projectId: "p1", tagId: "t1" }
            : name === "get_image_region_proposals"
              ? { projectId: "p1", imageId: "img1" }
              : {};
  return server.callTool(name, input);
}

async function measure(dispatch: (index: number) => Promise<unknown>): Promise<number> {
  const started = Bun.nanoseconds();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch(i);
  }
  const elapsedNs = Bun.nanoseconds() - started;
  return (ITERATIONS / elapsedNs) * 1e9;
}

const sdkOpsPerSec = await measure(sdkDispatch);
const mcpOpsPerSec = await measure(mcpDispatch);
const opsPerSec = Math.round((sdkOpsPerSec + mcpOpsPerSec) / 2);

if (served === 0) {
  throw new Error("benchmark served no requests");
}
if (SDK_ENDPOINTS.length === 0) {
  throw new Error("benchmark found no endpoints");
}

console.log(`sdk: ${Math.round(sdkOpsPerSec)} ops/sec over ${ITERATIONS} dispatches`);
console.log(`mcp: ${Math.round(mcpOpsPerSec)} ops/sec over ${ITERATIONS} dispatches`);
console.log(`requests served: ${served}, endpoints: ${SDK_ENDPOINTS.length}`);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
