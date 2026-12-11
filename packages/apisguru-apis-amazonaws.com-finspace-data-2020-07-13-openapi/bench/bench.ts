/**
 * Deterministic micro-benchmark for the SDK and the MCP dispatcher.
 *
 * Every iteration performs one real SDK dispatch (URL building, path
 * templating, header validation, body serialization and JSON parsing against
 * an in-process fetch) and one real MCP tool dispatch (Zod validation plus the
 * handler). The last line printed is the machine-readable result.
 */
import { FinSpaceDataClient, type JsonObject } from "../src/client";
import { MCP_TOOLS } from "../src/mcp";
import { rowParts } from "../src/rows";

const ITERATIONS = 12000;

const PATH_VALUES: Record<string, string> = {
  permissionGroupId: "pg1",
  userId: "u1",
  datasetId: "ds1",
  changesetId: "cs1",
  dataviewId: "dv1",
};

const BODY_VALUES: Record<string, JsonObject> = {
  CreateChangeset: { changeType: "REPLACE", sourceParams: { a: "b" }, formatParams: { a: "b" } },
  UpdateChangeset: { sourceParams: { a: "b" }, formatParams: { a: "b" } },
  CreateDataView: { destinationTypeParams: { destinationType: "S3" } },
  CreateDataset: { datasetTitle: "t", kind: "TABULAR", permissionGroupParams: {} },
  UpdateDataset: { datasetTitle: "t", kind: "TABULAR" },
  CreatePermissionGroup: { name: "n", applicationPermissions: ["CreateDataset"] },
  CreateUser: { emailAddress: "a@b.co", type: "APP_USER" },
};

/** Picks a deterministic operation for an iteration. */
function operationFor(iteration: number): (typeof MCP_TOOLS)[number] {
  const tool = MCP_TOOLS[iteration % MCP_TOOLS.length];
  if (tool === undefined) throw new Error("no MCP tool to dispatch");
  return tool;
}

/** Arguments that satisfy the required parameters of one operation. */
function argsFor(operationId: string, path: string): JsonObject {
  const args: JsonObject = {};
  for (const match of path.matchAll(/\{([^}]+)\}/g)) {
    const key = match[1] ?? "";
    args[key] = PATH_VALUES[key] ?? "x1";
  }
  const hashAt = path.indexOf("#");
  if (hashAt >= 0) {
    for (const key of path.slice(hashAt + 1).split("&")) {
      args[key] = key === "maxResults" ? 5 : "env1";
    }
  }
  return { ...args, ...BODY_VALUES[operationId] };
}

const fetchStub = (async (): Promise<Response> =>
  new Response(JSON.stringify({ ok: true, items: [1, 2, 3] }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  })) as unknown as typeof globalThis.fetch;

const sdk = new FinSpaceDataClient({ fetch: fetchStub, maxRetries: 0 });

/** Runs one SDK dispatch and one MCP dispatch. */
async function iteration(index: number): Promise<void> {
  const tool = operationFor(index);
  const { operationId, path } = rowParts(`${tool.method} ${tool.path} ${tool.name}`);
  const args = argsFor(operationId, path);
  await sdk.call(operationId, args);
  const parsed = tool.inputSchema.parse(args) as JsonObject;
  await tool.handler(parsed, sdk);
}

const started = performance.now();
for (let index = 0; index < ITERATIONS; index += 1) {
  await iteration(index);
}
const elapsedMs = performance.now() - started;

const opsPerSec = Math.round((ITERATIONS * 1000) / Math.max(elapsedMs, 0.001));

console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
