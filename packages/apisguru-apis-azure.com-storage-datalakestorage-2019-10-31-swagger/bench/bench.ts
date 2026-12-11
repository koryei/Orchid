/**
 * Deterministic micro-benchmark: real SDK dispatch and MCP tool dispatch
 * against an in-process fetch stub (no sockets, no timers).
 *
 * Prints, as its last line, JSON like {"opsPerSec": 123456, "iterations": 20000}.
 */
import { DataLakeStorageClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const ITERATIONS = 20_000;

const okBody = JSON.stringify({
  filesystems: [{ name: "demo", eTag: "0x8D9", lastModified: "2019-10-31T00:00:00Z" }],
  paths: [{ name: "data/file.txt", isDirectory: false, contentLength: 12 }],
});

const fetchStub: FetchLike = async (input, init) => {
  const url = String(input);
  if (!url.startsWith("https://azure.local/")) {
    throw new Error(`unexpected url ${url}`);
  }
  if (init?.method === "HEAD") {
    return new Response(null, { status: 200, headers: { ETag: "0x8D9" } });
  }
  return new Response(okBody, {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
};

const client = new DataLakeStorageClient({ fetch: fetchStub, accessToken: "bench-token" });
const server = createMcpServer(client);

/** Runs the SDK dispatch loop and returns the iteration count. */
async function benchSdk(iterations: number): Promise<number> {
  let done = 0;
  for (let i = 0; i < iterations; i += 1) {
    const result = await client.filesystemList({ resource: "account", maxResults: 10 });
    if (result.filesystems?.[0]?.name === "demo") {
      done += 1;
    }
  }
  return done;
}

/** Runs the MCP tool dispatch loop (schema parse + handler) and returns the count. */
async function benchMcp(iterations: number): Promise<number> {
  let done = 0;
  for (let i = 0; i < iterations; i += 1) {
    const result = await server.callTool("path_list", { filesystem: "demo", recursive: true });
    if (result.isError === undefined) {
      done += 1;
    }
  }
  return done;
}

const half = ITERATIONS / 2;
const started = performance.now();
const sdkDone = await benchSdk(half);
const mcpDone = await benchMcp(half);
const elapsedMs = performance.now() - started;

const dispatched = sdkDone + mcpDone;
if (dispatched !== ITERATIONS) {
  throw new Error(`benchmark dispatched ${dispatched} of ${ITERATIONS} iterations`);
}

const opsPerSec = Math.round((ITERATIONS / elapsedMs) * 1000);
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
