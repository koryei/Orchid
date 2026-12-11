import { describe, expect, test } from "bun:test";
import { ApiError, SearchServiceClient, type Index } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { chaos, empty, hang, json, malformed } from "./chaos-harness";

function clientFor(baseUrl: string, extra: Record<string, unknown> = {}): SearchServiceClient {
  return new SearchServiceClient({ baseUrl, apiKey: "chaos-key", baseDelayMs: 1, ...extra });
}

const INDEX: Index = { name: "hotels", fields: [{ name: "hotelId", type: "Edm.String", key: true }] };

/** Extract the quoted resource name from a path such as `/indexes('hotels')`. */
function quotedName(path: string): string {
  const match = /'([^']*)'/.exec(path);
  return match?.[1] ?? "";
}

describe("chaos: stateful sequencing", () => {
  test("a create/read/update/delete lifecycle sees changing server state", async () => {
    const store = new Map<string, string>();
    const server = chaos((_call, recorded) => {
      const key = quotedName(recorded.path);
      if (recorded.method === "POST" || recorded.method === "PUT") {
        const parsed = JSON.parse(recorded.body ?? "{}") as { name?: string };
        store.set(key === "" ? (parsed.name ?? "unknown") : key, recorded.body ?? "{}");
        return json(JSON.parse(recorded.body ?? "{}"), recorded.method === "POST" ? 201 : 200);
      }
      if (recorded.method === "DELETE") {
        store.delete(key);
        return empty(204);
      }
      const found = store.get(key);
      return found === undefined ? json({ message: "not found" }, 404) : json(JSON.parse(found));
    });
    const client = clientFor(server.baseUrl);
    await expect(client.getIndex("hotels")).rejects.toThrow("HTTP 404");
    await client.createIndex(INDEX);
    expect((await client.getIndex("hotels")).name).toBe("hotels");
    await client.createOrUpdateIndex("hotels", { ...INDEX, name: "hotels-v2" });
    expect((await client.getIndex("hotels")).name).toBe("hotels-v2");
    await client.deleteIndex("hotels");
    await expect(client.getIndex("hotels")).rejects.toThrow("HTTP 404");
    expect(server.calls.map((call) => call.method)).toEqual(["GET", "POST", "GET", "PUT", "GET", "DELETE", "GET"]);
  });

  test("every request carries the api-version query and the api key header", async () => {
    const server = chaos(() => json({ value: [] }));
    const client = clientFor(server.baseUrl);
    await client.listIndexes();
    await client.listDataSources();
    for (const call of server.calls) {
      expect(call.query).toContain("api-version=2017-11-11-Preview");
      expect(call.apiKey).toBe("chaos-key");
    }
  });

  test("a quoted path segment survives a round trip", async () => {
    const server = chaos(() => json(INDEX));
    await clientFor(server.baseUrl).getIndex("hotels");
    expect(server.calls[0]?.path).toBe("/indexes('hotels')");
  });

  test("404 bodies are preserved on the ApiError", async () => {
    const server = chaos(() => json({ message: "missing index" }, 404));
    const error = await clientFor(server.baseUrl).getIndex("nope").catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(404);
      expect(error.body).toEqual({ message: "missing index" });
    }
    expect(server.calls).toHaveLength(1);
  });
});

describe("chaos: MCP dispatch under failure", () => {
  test("a 503 storm is retried by the MCP tool handler and reported as an error", async () => {
    const server = chaos(() => json({ message: "down" }, 503));
    const serverTools = createMcpServer(clientFor(server.baseUrl, { maxRetries: 1 }));
    const result = await serverTools.callTool("indexes_get", { indexName: "hotels" });
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("503:")).toBe(true);
    expect(server.calls).toHaveLength(2);
  });

  test("an MCP handler recovers when the outage clears", async () => {
    const server = chaos((call) => (call === 1 ? json({ message: "down" }, 502) : json({ value: [INDEX] })));
    const serverTools = createMcpServer(clientFor(server.baseUrl, { maxRetries: 2 }));
    const result = await serverTools.callTool("indexes_list", {});
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(result.content[0]?.text ?? "{}")).toEqual({ value: [INDEX] });
  });

  test("malformed JSON from the server becomes an MCP error envelope", async () => {
    const server = chaos(() => malformed(200));
    const serverTools = createMcpServer(clientFor(server.baseUrl));
    const result = await serverTools.callTool("skillsets_list", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });

  test("a timeout inside an MCP handler is reported instead of hanging", async () => {
    const server = chaos(() => hang(300));
    const serverTools = createMcpServer(clientFor(server.baseUrl, { timeoutMs: 10, maxRetries: 0 }));
    const result = await serverTools.callTool("synonymmaps_list", {});
    expect(result.isError).toBe(true);
  });

  test("a 204 delete through MCP serialises a null payload", async () => {
    const server = chaos(() => empty(204));
    const serverTools = createMcpServer(clientFor(server.baseUrl));
    const result = await serverTools.callTool("indexes_delete", { indexName: "hotels" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("null");
    expect(server.calls[0]?.method).toBe("DELETE");
  });
});
