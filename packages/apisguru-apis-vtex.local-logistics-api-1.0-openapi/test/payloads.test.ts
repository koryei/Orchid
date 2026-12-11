import { describe, expect, it } from "bun:test";
import { ApiError, callTool, createClient, createMcpServer } from "../src/index";
import { StatefulMock, base, failure, jsonResponse, mockFetch } from "./support";

function client(overrides: Parameters<typeof createClient>[0] = {}): ReturnType<typeof createClient> {
  return createClient({ baseUrl: base, baseDelayMs: 2, ...overrides });
}

describe("chaos: malformed and empty payloads", () => {
  it("returns the raw text when the body is not JSON", async () => {
    const { fetch } = mockFetch(() => new Response("<html>gateway</html>", { status: 200 }));
    const sdk = client({ fetch });

    const result = await sdk.byId<string>("all_docks");

    expect(result).toBe("<html>gateway</html>");
  });

  it("refuses to parse a truncated JSON body and surfaces it verbatim", async () => {
    const { fetch } = mockFetch(() => new Response('{"id":"1a8bce3","name":"Cen', { status: 200 }));
    const sdk = client({ fetch });

    const result = await sdk.byId<string>("dock_by_id", { path: { dockId: "1a8bce3" } });

    expect(result).toBe('{"id":"1a8bce3","name":"Cen');
  });

  it("falls back to the status code when a malformed error body has no message", async () => {
    const { fetch } = mockFetch(() => new Response("<<<not json>>>", { status: 400 }));
    const sdk = client({ fetch, maxRetries: 0 });

    const error = await failure(sdk.byId("all_docks"));

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(400);
    expect(error.message).toBe("HTTP 400");
  });

  it("returns undefined for an empty 204 response", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const sdk = client({ fetch });

    const result = await sdk.byId("delete_shipping_policy", { path: { id: "1" } });

    expect(result).toBeUndefined();
    expect(calls).toHaveLength(1);
  });

  it("maps an empty 204 to an ok envelope through the MCP server", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const server = createMcpServer(client({ fetch }));

    const result = await server.callTool("remove_warehouse", { warehouseId: "15bfc76" });

    expect(result).toEqual({ ok: true });
  });

  it("returns undefined for a 200 with an empty body", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 200 }));
    const sdk = client({ fetch });

    const result = await sdk.byId("activate_dock", { path: { dockId: "1a8bce3" } });

    expect(result).toBeUndefined();
  });

  it("fails when the response stream is truncated mid-body", async () => {
    const truncated = (): Response =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(new TextEncoder().encode('{"skus":['));
            controller.error(new Error("connection reset"));
          },
        }),
        { status: 200 },
      );
    const { fetch } = mockFetch(() => truncated());
    const sdk = client({ fetch, maxRetries: 0 });

    const error = await failure(sdk.byId("inventory_by_sku", { path: { skuId: "2390059" } }));

    expect(error.message).toBe("connection reset");
  });
});

describe("chaos: stateful mock endpoint", () => {
  it("replays a scripted 429 then 503 then success sequence", async () => {
    const mock = new StatefulMock(
      [
        { kind: "status", status: 429, headers: { "Retry-After": "0" } },
        { kind: "status", status: 503 },
        { kind: "ok", body: { id: "1a8bce3" } },
      ],
      { kind: "ok", body: { id: "1a8bce3" } },
    );
    const sdk = client({ fetch: mock.fetch, maxRetries: 3 });

    const result = await sdk.byId<{ id: string }>("dock_by_id", { path: { dockId: "1a8bce3" } });

    expect(result.id).toBe("1a8bce3");
    expect(mock.count).toBe(3);
  });

  it("recovers from a malformed 200 followed by a good payload", async () => {
    const mock = new StatefulMock([{ kind: "malformed", text: "{oops" }], { kind: "ok", body: { id: "ok" } });
    const sdk = client({ fetch: mock.fetch });

    const first = await sdk.byId<string>("all_docks");
    const second = await sdk.byId<{ id: string }>("all_docks");

    expect(first).toBe("{oops");
    expect(second.id).toBe("ok");
    expect(mock.count).toBe(2);
  });

  it("keeps retrying an outage that never clears and reports the last status", async () => {
    const mock = new StatefulMock([], { kind: "status", status: 502 });
    const sdk = client({ fetch: mock.fetch, maxRetries: 2 });

    const error = await failure(sdk.byId("all_holidays"));

    expect((error as ApiError).status).toBe(502);
    expect(mock.count).toBe(3);
  });

  it("preserves per-call ordering of the recorded requests", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const sdk = client({ fetch });

    await sdk.byId("all_docks");
    await sdk.byId("all_warehouses");
    await sdk.byId("all_holidays");

    expect(calls.map((call) => call.url)).toEqual([
      `${base}/api/logistics/pvt/configuration/docks`,
      `${base}/api/logistics/pvt/configuration/warehouses`,
      `${base}/api/logistics/pvt/configuration/holidays`,
    ]);
  });

  it("rejects an MCP call whose arguments miss a required path parameter", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const sdk = client({ fetch });

    const error = await failure(callTool(sdk, "dock_by_id", {}));

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });
});
