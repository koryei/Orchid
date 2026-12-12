/**
 * Dispatch benchmark for the Appwrite SDK and MCP server.
 *
 * Runs real `callMcpTool` dispatches (Zod validation, URL building, header
 * assembly, transport, JSON parsing) against an in-process mock transport and
 * prints the measured throughput as JSON on the last line.
 */
import { AppwriteClient } from "../src/client";
import { MCP_TOOLS_BY_NAME, callMcpTool } from "../src/mcp";

const ITERATIONS = 12_000;

const PAYLOADS: Record<string, unknown> = {
  GET: { $id: "id-1", sum: 0, documents: [], teams: [], sessions: [], files: [], memberships: [] },
  POST: { $id: "id-2", jwt: "jwt-token", sum: 0 },
  PATCH: { $id: "id-3", confirm: true },
  PUT: { $id: "id-4" },
  DELETE: {},
};

const mockFetch = (async (_input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  const method = init?.method ?? "GET";
  const payload = PAYLOADS[method] ?? {};
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
}) as typeof globalThis.fetch;

const client = new AppwriteClient({
  baseUrl: "https://appwrite.io/v1",
  projectId: "bench-project",
  jwt: "bench-jwt",
  fetch: mockFetch,
  maxRetries: 0,
});

interface Dispatch {
  tool: string;
  args: unknown;
}

const DISPATCHES: readonly Dispatch[] = [
  { tool: "account_get", args: {} },
  { tool: "account_get_prefs", args: {} },
  { tool: "account_get_session", args: { sessionId: "current" } },
  { tool: "account_create_o_auth2_session", args: { provider: "github", scopes: ["repo"] } },
  { tool: "avatars_get_qr", args: { text: "orchid", size: 200 } },
  { tool: "avatars_get_browser", args: { code: "aa", width: 64 } },
  { tool: "database_list_documents", args: { collectionId: "movies", filters: ["title=Heat"], limit: 10 } },
  { tool: "database_create_document", args: { collectionId: "movies", data: { title: "Heat" } } },
  { tool: "database_get_document", args: { collectionId: "movies", documentId: "doc-1" } },
  { tool: "functions_create_execution", args: { functionId: "fn-1", data: "payload" } },
  { tool: "locale_get", args: {} },
  { tool: "locale_get_countries", args: {} },
  { tool: "storage_list_files", args: { limit: 5 } },
  { tool: "storage_get_file_preview", args: { fileId: "file-1", width: 100, output: "png" } },
  { tool: "teams_list", args: { orderType: "DESC" } },
  { tool: "teams_update_membership_status", args: { teamId: "team-1", membershipId: "member-1", userId: "u", secret: "s" } },
];

async function run(): Promise<number> {
  for (const dispatch of DISPATCHES) {
    if (!MCP_TOOLS_BY_NAME.has(dispatch.tool)) {
      throw new Error(`Unknown benchmark tool: ${dispatch.tool}`);
    }
  }
  // Warm-up keeps JIT noise out of the measured window.
  for (let i = 0; i < 200; i++) {
    const dispatch = DISPATCHES[i % DISPATCHES.length];
    if (dispatch) {
      await callMcpTool(dispatch.tool, dispatch.args, client);
    }
  }
  const started = performance.now();
  for (let i = 0; i < ITERATIONS; i++) {
    const dispatch = DISPATCHES[i % DISPATCHES.length];
    if (!dispatch) {
      continue;
    }
    await callMcpTool(dispatch.tool, dispatch.args, client);
  }
  const elapsedMs = performance.now() - started;
  return Math.round(ITERATIONS / (elapsedMs / 1000));
}

const opsPerSec = await run();
console.log(JSON.stringify({ opsPerSec, iterations: ITERATIONS }));
