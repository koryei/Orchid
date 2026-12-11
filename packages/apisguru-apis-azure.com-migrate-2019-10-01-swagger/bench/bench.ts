/**
 * Deterministic micro-benchmark for the SDK request pipeline and the MCP tool
 * dispatch layer.
 *
 * Every iteration performs one real dispatch: either an SDK method call that
 * walks URL building, header assembly, token resolution, fetch and JSON parse,
 * or an MCP tool call that additionally parses the Zod input schema and
 * serializes the result envelope. The fetch implementation is an in-process
 * stub so the numbers measure Orchid's own code, not the network.
 *
 * Prints exactly one JSON object on the last line:
 * `{"opsPerSec": number, "iterations": number}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const SUBSCRIPTION = "6393a73f-8d55-47ef-b6dd-179b3e0c7910";
const RESOURCE_GROUP = "abgoyal-westEurope";
const PROJECT = "abgoyalWEselfhostb72bproject";
const ITERATIONS = 12000;

const PROJECT_PATH = `/subscriptions/${SUBSCRIPTION}/resourcegroups/${RESOURCE_GROUP}/providers/Microsoft.Migrate/assessmentProjects/${PROJECT}`;

const PROJECT_BODY = {
  id: PROJECT_PATH,
  name: PROJECT,
  location: "westeurope",
  type: "Microsoft.Migrate/assessmentprojects",
  properties: {
    projectStatus: "Active",
    provisioningState: "Succeeded",
    numberOfAssessments: 3,
    numberOfGroups: 2,
    numberOfMachines: 28,
  },
};

const MACHINE_LIST_BODY = {
  value: [
    {
      id: `${PROJECT_PATH}/machines/269ef295-a38d-4f8f-9779-77ce79088311`,
      name: "269ef295-a38d-4f8f-9779-77ce79088311",
      type: "Microsoft.Migrate/assessmentprojects/machines",
      properties: { displayName: "bench-machine", numberOfCores: 8, megabytesOfMemory: 16384 },
    },
  ],
};

const PROJECT_PARAMS = { resourceGroupName: RESOURCE_GROUP, projectName: PROJECT } as const;

/** In-process fetch stub: same Response objects a real server would return. */
const fetchStub: FetchLike = async (input) => {
  const url = new URL(input instanceof Request ? input.url : String(input));
  const body = url.pathname.endsWith("/machines") ? MACHINE_LIST_BODY : PROJECT_BODY;
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

async function main(): Promise<void> {
  const client = new OrchidClient({
    fetch: fetchStub,
    subscriptionId: SUBSCRIPTION,
    accessToken: "bench-token",
  });
  const server = createMcpServer(client);

  const sdkProject = (): Promise<unknown> => client.getProject(PROJECT_PARAMS);
  const sdkMachines = (): Promise<unknown> => client.listMachines(PROJECT_PARAMS);
  const mcpProject = (): Promise<unknown> =>
    server.callTool("projects_get", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
    });
  const mcpMachines = (): Promise<unknown> =>
    server.callTool("machines_list_by_project", {
      subscriptionId: SUBSCRIPTION,
      resourceGroupName: RESOURCE_GROUP,
      projectName: PROJECT,
    });

  const dispatches: readonly (() => Promise<unknown>)[] = [sdkProject, sdkMachines, mcpProject, mcpMachines];

  // Warm up the JIT so the measurement is not dominated by first-call costs.
  for (let warm = 0; warm < 500; warm += 1) {
    await dispatches[warm % dispatches.length]?.();
  }

  const started = performance.now();
  for (let index = 0; index < ITERATIONS; index += 1) {
    await dispatches[index % dispatches.length]?.();
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / Math.max(elapsedMs, 0.001)) * 1000);

  console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
}

await main();
