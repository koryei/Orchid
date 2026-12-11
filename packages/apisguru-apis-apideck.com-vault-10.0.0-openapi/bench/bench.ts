/**
 * Deterministic micro-benchmark for the Vault SDK and MCP dispatch.
 *
 * Runs a warm-up, then `ITERATIONS` real dispatches per measured section and
 * prints, as the last line, JSON `{"opsPerSec": N, "iterations": M}`.
 */
import { performance } from "node:perf_hooks";
import { OrchidClient, SDK_ENDPOINTS, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 10_000;

const body = JSON.stringify({ status_code: 200, data: [{ id: "crm+pipedrive" }] });

const fetchImpl: FetchLike = async () =>
  new Response(body, { status: 200, headers: { "Content-Type": "application/json" } });

function dispatchAll(client: OrchidClient, round: number): Promise<unknown> {
  const entry = SDK_ENDPOINTS[round % SDK_ENDPOINTS.length];
  const consumer = { consumerId: `consumer-${round % 32}` };
  const connection = { unifiedApi: "crm", serviceId: `service-${round % 16}` };
  const resource = { ...connection, resource: "leads" };
  const mapping = { ...connection, targetFieldId: `hris+employees+field_${round % 8}` };
  switch (entry?.operationId) {
    case "connectionsAuthorize":
      return client.connectionsAuthorize({
        serviceId: "pipedrive",
        applicationId: "app-1",
        state: "s-1",
        redirectUri: "https://example.com/cb",
        scope: ["openid"],
      });
    case "connectionsCallback":
      return client.connectionsCallback({ state: "s-1", code: "code-1" });
    case "connectionsAll":
      return client.connectionsAll({ api: "crm", configured: true });
    case "connectionsDelete":
      return client.connectionsDelete(connection);
    case "connectionsOne":
      return client.connectionsOne(connection);
    case "connectionsUpdate":
      return client.connectionsUpdate({ ...connection, body: { enabled: true } });
    case "connectionsAdd":
      return client.connectionsAdd({ ...connection, body: { enabled: true } });
    case "connectionsImport":
      return client.connectionsImport({ ...connection, body: { credentials: {} } });
    case "connectionsToken":
      return client.connectionsToken(connection);
    case "connectionSettingsAll":
      return client.connectionSettingsAll(resource);
    case "connectionSettingsUpdate":
      return client.connectionSettingsUpdate({ ...resource, body: { enabled: true } });
    case "customFieldsAll":
      return client.customFieldsAll(resource);
    case "connectionsExample":
      return client.connectionsExample(resource);
    case "connectionsSchema":
      return client.connectionsSchema(resource);
    case "consumersAll":
      return client.consumersAll({ limit: 20 });
    case "consumersAdd":
      return client.consumersAdd({ body: { consumer_id: "c1" } });
    case "consumersDelete":
      return client.consumersDelete(consumer);
    case "consumersOne":
      return client.consumersOne(consumer);
    case "consumersUpdate":
      return client.consumersUpdate({ ...consumer, body: { name: "n" } });
    case "consumerRequestCountsAll":
      return client.consumerRequestCountsAll({
        consumerId: "c1",
        startDatetime: "2021-05-01T00:00:00.000Z",
        endDatetime: "2021-05-30T00:00:00.000Z",
      });
    case "customMappingsDelete":
      return client.customMappingsDelete(mapping);
    case "customMappingsOne":
      return client.customMappingsOne(mapping);
    case "customMappingsUpdate":
      return client.customMappingsUpdate({ ...mapping, body: { value: "v" } });
    case "customMappingsAdd":
      return client.customMappingsAdd({ ...mapping, body: { value: "v" } });
    case "logsAll":
      return client.logsAll({ filter: { connector_id: "crm+salesforce" }, limit: 10 });
    case "connectionsRevoke":
      return client.connectionsRevoke({
        serviceId: "pipedrive",
        applicationId: "app-1",
        state: "s-1",
        redirectUri: "https://example.com/cb",
      });
    case "sessionsCreate":
      return client.sessionsCreate({ body: { redirect_uri: "https://app.test" } });
    default:
      return client.connectionsAll();
  }
}

async function measure(label: string, task: (round: number) => Promise<unknown>): Promise<number> {
  for (let round = 0; round < 200; round += 1) {
    await task(round);
  }
  const started = performance.now();
  for (let round = 0; round < ITERATIONS; round += 1) {
    await task(round);
  }
  const elapsedMs = performance.now() - started;
  const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
  process.stderr.write(`${label}: ${opsPerSec} ops/sec over ${ITERATIONS} iterations\n`);
  return opsPerSec;
}

async function main(): Promise<void> {
  const client = new OrchidClient({ fetch: fetchImpl, apiKey: "key-123", appId: "app-1" });
  const server = createMcpServer(client);
  const toolNames = server.listTools().map((tool) => tool.name);
  const inputs: readonly unknown[] = [
    { unifiedApi: "crm", serviceId: "pipedrive" },
    { consumerId: "consumer-1" },
    { limit: 20 },
    {},
  ];

  const sdkOps = await measure("sdk", (round) => dispatchAll(client, round));
  const mcpOps = await measure("mcp", (round) => {
    const name = toolNames[round % toolNames.length] ?? "connections_all";
    return server.callTool(name, inputs[round % inputs.length]);
  });

  const opsPerSec = Math.round((sdkOps + mcpOps) / 2);
  process.stdout.write(`${JSON.stringify({ opsPerSec, iterations: ITERATIONS })}\n`);
}

await main();
