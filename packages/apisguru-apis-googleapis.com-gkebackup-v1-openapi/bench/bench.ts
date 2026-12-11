/**
 * Deterministic dispatch benchmark for the SDK and the MCP server.
 *
 * Runs >= 10,000 real dispatches against an in-memory fetch and prints, as its
 * last line, `{"opsPerSec": N, "iterations": M}`.
 */
import { OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

const PARENT = "projects/p1/locations/us-central1";
const ITERATIONS = 10_000;

const payload = JSON.stringify({
  locations: [{ locationId: "us-central1", name: `${PARENT}/locations/us-central1` }],
  backupPlans: [{ name: `${PARENT}/backupPlans/bp` }],
  backups: [{ name: `${PARENT}/backupPlans/bp/backups/b` }],
  restorePlans: [{ name: `${PARENT}/restorePlans/rp` }],
  restores: [{ name: `${PARENT}/restorePlans/rp/restores/r` }],
  volumeBackups: [{ name: `${PARENT}/volumeBackups/vb` }],
  volumeRestores: [{ name: `${PARENT}/volumeRestores/vr` }],
  name: "operations/op-1",
  version: 3,
  bindings: [{ role: "roles/owner", members: ["user:a@example.test"] }],
  permissions: ["backup.get"],
});

const fetchImpl: FetchLike = async () =>
  new Response(payload, { status: 200, headers: { "Content-Type": "application/json" } });

const client = new OrchidClient({ fetch: fetchImpl, baseDelayMs: 0, maxRetries: 0 });
const server = createMcpServer(client);

const sdkDispatch = (): Promise<unknown> => client.listBackupPlans(PARENT, { pageSize: 10, pageToken: "tok" });
const mcpDispatch = (): Promise<unknown> => server.callTool("list_backup_plans", { parent: PARENT, pageSize: 10 });

/** Time `iterations` sequential dispatches of `dispatch`. */
async function measure(dispatch: () => Promise<unknown>): Promise<number> {
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i += 1) {
    await dispatch();
  }
  const elapsedMs = performance.now() - started;
  return Math.round((ITERATIONS / elapsedMs) * 1000);
}

const sdkOps = await measure(sdkDispatch);
const mcpOps = await measure(mcpDispatch);

process.stdout.write(
  `sdk: ${sdkOps} ops/sec, mcp: ${mcpOps} ops/sec over ${ITERATIONS} iterations each\n` +
    `${JSON.stringify({ opsPerSec: Math.min(sdkOps, mcpOps), iterations: ITERATIONS })}\n`
);
