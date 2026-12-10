import { describe, expect, test } from "bun:test";
import { ApiError, OrchidClient, type FetchLike } from "../src/client";
import { createMcpServer } from "../src/mcp";

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("error handling", () => {
  test("text error bodies are preserved on ApiError", async () => {
    const fetchImpl: FetchLike = async () =>
      new Response("quota exceeded", { status: 400, headers: { "Content-Type": "text/plain" } });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    const error = await client.listReleases({ parent: "sites/demo" }).catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(400);
      expect(error.body).toBe("quota exceeded");
    }
  });

  test("empty successful responses decode to undefined", async () => {
    const fetchImpl: FetchLike = async () => new Response(null, { status: 200 });
    const client = new OrchidClient({ fetch: fetchImpl });
    await expect(client.deleteVersion({ name: "sites/demo/versions/1" })).resolves.toBeUndefined();
  });

  test("network failures retry and then surface the original error", async () => {
    let calls = 0;
    const fetchImpl: FetchLike = async () => {
      calls += 1;
      throw new Error("socket hang up");
    };
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 1, baseDelayMs: 1 });
    await expect(client.listSites({ parent: "projects/demo" })).rejects.toThrow("socket hang up");
    expect(calls).toBe(2);
  });

  test("MCP handlers return the ApiError status prefix", async () => {
    const fetchImpl: FetchLike = async () => jsonResponse({ error: { message: "not found" } }, 404);
    const server = createMcpServer(new OrchidClient({ fetch: fetchImpl, maxRetries: 0 }));
    const result = await server.callTool("list_channels", { parent: "sites/demo" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("404:");
    expect(result.content[0]?.text).toContain("not found");
  });

  test("custom base URLs are honoured for every call", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      seen.push(String(input));
      return jsonResponse({ versions: [] });
    };
    const client = new OrchidClient({ fetch: fetchImpl, baseUrl: "https://proxy.example.test/" });
    await client.listVersions({ parent: "sites/demo", filter: "status=FINALIZED" });
    const url = new URL(seen[0] ?? "");
    expect(url.origin).toBe("https://proxy.example.test");
    expect(url.pathname).toBe("/v1beta1/sites/demo/versions");
    expect(url.searchParams.get("filter")).toBe("status=FINALIZED");
  });
});
