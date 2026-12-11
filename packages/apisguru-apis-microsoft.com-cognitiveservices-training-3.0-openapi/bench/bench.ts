/**
 * Deterministic micro-benchmark for the Custom Vision Training SDK + MCP server.
 *
 * Every iteration performs one real dispatch (SDK method call over an in-memory
 * transport, or MCP tool invocation with schema validation) and the last line of
 * stdout is the JSON metrics object consumed by the milestone gate.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer, createMcpTools } from "../src/mcp";

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const ITERATION_ID = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";
const TAG_ID = "cf0f83fb-ebaa-4b25-8e34-613a6a0b8a12";
const MINIMUM_ITERATIONS = 10_000;

const transport: FetchLike = async () =>
  new Response(JSON.stringify({ id: PROJECT_ID, name: "bench", ok: true }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });

const client = new OrchidClient({ baseUrl: "https://bench.local/customvision/v3.0/training", fetch: transport });
const server = createMcpServer(client);
const tools = createMcpTools(client);
const toolByName = new Map(tools.map((tool) => [tool.name, tool]));

function requireTool(name: string) {
  const tool = toolByName.get(name);
  if (!tool) {
    throw new Error(`bench tool missing: ${name}`);
  }
  return tool;
}

const getDomains = requireTool("get_domains");
const getProject = requireTool("get_project");
const createTag = requireTool("create_tag");

type Dispatch = () => Promise<unknown>;

const dispatches: readonly Dispatch[] = [
  () => client.getDomains(),
  () => client.getDomain(PROJECT_ID),
  () => client.getProjects(),
  () => client.createProject({ name: "bench-project", classificationType: "Multiclass" }),
  () => client.getProject(PROJECT_ID),
  () => client.updateProject(PROJECT_ID, { name: "renamed" }),
  () => client.deleteProject(PROJECT_ID),
  () => client.getIterations(PROJECT_ID),
  () => client.getIteration(PROJECT_ID, ITERATION_ID),
  () => client.getTags(PROJECT_ID),
  () => client.createTag(PROJECT_ID, { name: "bench-tag" }),
  () => client.getTag(PROJECT_ID, TAG_ID),
  () => client.trainProject(PROJECT_ID, { forceTrain: true }),
  () => client.getTaggedImages(PROJECT_ID, { tagIds: [TAG_ID], take: 10 }),
  () => server.callTool("get_domains", {}),
  () => server.callTool("get_project", { projectId: PROJECT_ID }),
  () => server.callTool("create_tag", { projectId: PROJECT_ID, name: "bench-tag" }),
  async () => getDomains.handler({}),
  async () => getProject.handler({ projectId: PROJECT_ID }),
  async () => createTag.handler({ projectId: PROJECT_ID, name: "bench-tag" }),
];

// Warm up so the first-iteration module/response costs do not dominate.
for (const dispatch of dispatches) {
  await dispatch();
}

let iterations = 0;
const startedAt = performance.now();
while (iterations < MINIMUM_ITERATIONS) {
  for (const dispatch of dispatches) {
    await dispatch();
    iterations += 1;
  }
}
const elapsedMs = performance.now() - startedAt;
const opsPerSec = Math.round((iterations / elapsedMs) * 1000);

console.log(`bench: ${iterations} dispatches over ${elapsedMs.toFixed(1)}ms`);
console.log(JSON.stringify({ opsPerSec, iterations }));
