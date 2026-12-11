import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpTools } from "../src/mcp";
import { CIRCUIT, CIRCUIT_PARAMS, json, mockServer } from "../test/chaos-mock";

const ITERATIONS = 12_000;
const WARMUP = 500;

const server = mockServer(() => json(CIRCUIT));
const fetchFn: FetchLike = server.fetch;

const client = new OrchidClient({
  fetch: fetchFn,
  baseUrl: "https://management.azure.com",
  accessToken: "bench-token",
  maxRetries: 0,
});

const tools = createMcpTools(client);
const found = tools.find((entry) => entry.name === "express_route_circuits_get");
if (!found) {
  throw new Error("express_route_circuits_get tool missing");
}
const getTool = found;

const dispatch = async (index: number): Promise<void> => {
  if (index % 2 === 0) {
    await client.expressRouteCircuitsGet(CIRCUIT_PARAMS);
    return;
  }
  await getTool.handler(CIRCUIT_PARAMS);
};

for (let index = 0; index < WARMUP; index += 1) {
  await dispatch(index);
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await dispatch(index);
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(
  JSON.stringify({ opsPerSec, iterations: ITERATIONS, elapsedMs: Math.round(elapsedMs) })
);
