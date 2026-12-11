import { afterEach, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { startChaosServer, type ChaosServer } from "./support";

const servers: ChaosServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function serve(
  handler: (request: Request, url: URL, hit: number) => Response | Promise<Response>
): ChaosServer {
  const server = startChaosServer(handler);
  servers.push(server);
  return server;
}

describe("chaos: real HTTP server", () => {
  test("429 then 503 then 200 recovers over a stateful server", async () => {
    const server = serve((_request, _url, hit) => {
      if (hit === 1) {
        return new Response(JSON.stringify({ message: "slow" }), {
          status: 429,
          headers: { "Retry-After": "0", "Content-Type": "application/json" },
        });
      }
      if (hit === 2) {
        return new Response(JSON.stringify({ message: "down" }), {
          status: 503,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ sid: "ZS1", friendly_name: "live" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      maxRetries: 2,
      baseDelayMs: 1,
    });
    await expect(client.fetchService("ZS1")).resolves.toEqual({
      sid: "ZS1",
      friendly_name: "live",
    });
    expect(server.hits).toBe(3);
  });

  test("a hanging server route is cut off by the client timeout", async () => {
    const server = serve(() => new Promise<Response>(() => undefined));
    const client = new OrchidClient({
      baseUrl: server.baseUrl,
      timeoutMs: 25,
      maxRetries: 0,
    });
    const started = performance.now();
    await expect(client.listService()).rejects.toThrow("aborted");
    expect(performance.now() - started).toBeLessThan(3000);
  });

  test("malformed JSON from the wire is rejected", async () => {
    const server = serve(() => new Response('{"services": [', { status: 200 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    const error = await client.listService().catch((thrown: unknown) => thrown);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.message).toBe("Malformed JSON response");
    }
  });

  test("empty 204 from the wire resolves to undefined in SDK and MCP", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.deleteEnvironment("ZS1", "ZE2")).resolves.toBeUndefined();
    const result = await createMcpServer(client).callTool("delete_environment", {
      ServiceSid: "ZS1",
      Sid: "ZE2",
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("204 No Content");
  });

  test("form bodies and query strings reach the server intact", async () => {
    const seen: { query: string; body: string; method: string }[] = [];
    const server = serve(async (request, url) => {
      seen.push({
        query: url.search,
        body: request.method === "POST" ? await request.text() : "",
        method: request.method,
      });
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await client.listService({ PageSize: 7, PageToken: "PT1" });
    await client.createVariable("ZS1", "ZE2", { Key: "API_KEY", Value: "v 1" });
    expect(seen[0]?.query).toContain("PageSize=7");
    expect(seen[0]?.query).toContain("PageToken=PT1");
    expect(seen[1]?.method).toBe("POST");
    const body = new URLSearchParams(seen[1]?.body ?? "");
    expect(body.get("Key")).toBe("API_KEY");
    expect(body.get("Value")).toBe("v 1");
  });

  test("path traversal never reaches the server", async () => {
    const server = serve(() => new Response("{}", { status: 200 }));
    const client = new OrchidClient({ baseUrl: server.baseUrl, maxRetries: 0 });
    await expect(client.fetchService("../admin")).rejects.toThrow("Path traversal blocked");
    expect(server.hits).toBe(0);
  });
});
