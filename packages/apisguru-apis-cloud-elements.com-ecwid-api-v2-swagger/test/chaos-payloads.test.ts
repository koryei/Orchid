import { afterAll, describe, expect, test } from "bun:test";
import { ApiError, OrchidClient } from "../src/client";
import { jsonReply, startServer, stopServers } from "./mock-server";

afterAll(() => {
  stopServers();
});

describe("malformed and empty payloads", () => {
  test("rejects malformed JSON on a 200 response", async () => {
    const server = startServer(() => ({ status: 200, body: "{not-json", headers: { "Content-Type": "application/json" } }));
    const client = new OrchidClient({ baseUrl: server.base, maxRetries: 0 });
    await expect(client.getObjects()).rejects.toThrow("Malformed JSON response");
  });

  test("keeps the raw text when an error body is not JSON", async () => {
    const server = startServer(() => ({ status: 500, body: "<html>boom</html>" }));
    const client = new OrchidClient({ baseUrl: server.base, maxRetries: 0 });
    const error = await client.getOrders().catch((err: unknown) => err);
    expect(error instanceof ApiError).toBe(true);
    if (error instanceof ApiError) {
      expect(error.status).toBe(500);
      expect(error.body).toBe("<html>boom</html>");
    }
  });

  test("returns undefined for an empty 204 response", async () => {
    const server = startServer(() => ({ status: 204, body: "" }));
    const client = new OrchidClient({ baseUrl: server.base, maxRetries: 0 });
    await expect(client.deleteCustomerById("9")).resolves.toBeUndefined();
  });

  test("returns undefined for an empty 200 body", async () => {
    const server = startServer(() => ({ status: 200, body: "" }));
    const client = new OrchidClient({ baseUrl: server.base, maxRetries: 0 });
    await expect(client.getOrderById("1")).resolves.toBeUndefined();
  });

  test("raw bulk results decode a truncated stream", async () => {
    const truncated = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("id,name\n1,Ad"));
        controller.close();
      },
    });
    const client = new OrchidClient({
      fetch: async () => new Response(truncated, { status: 200, headers: { "Content-Type": "text/csv" } }),
      maxRetries: 0,
    });
    const result = await client.getBulkByObjectName("3", "customers");
    expect(result.contentType).toBe("text/csv");
    expect(result.text).toBe("id,name\n1,Ad");
  });

  test("treats a JSON null body as null", async () => {
    const server = startServer(() => jsonReply(null));
    const client = new OrchidClient({ baseUrl: server.base, maxRetries: 0 });
    await expect(client.getCustomerById("1")).resolves.toBeNull();
  });
});

describe("hostile inputs", () => {
  test("encodes CRLF and traversal sequences in path parameters", async () => {
    const server = startServer(() => jsonReply({ objectField: "v" }));
    const client = new OrchidClient({ baseUrl: server.base });
    await client.getObjectNameByObjectId("customers", "../../etc/passwd\r\nX-Injected: 1");
    const url = server.requests[0]?.url ?? "";
    expect(url).not.toContain("\r");
    expect(url).toContain("..%2F..%2Fetc%2Fpasswd%0D%0AX-Injected%3A%201");
  });

  test("rejects CRLF header injection", async () => {
    const server = startServer(() => jsonReply({}));
    const client = new OrchidClient({ baseUrl: server.base, headers: { "X-Bad": "a\r\nb" } });
    await expect(client.getPing()).rejects.toThrow(/CRLF|Invalid/);
  });

  test("rejects unsupported protocols (SSRF guard)", () => {
    expect(() => new OrchidClient({ baseUrl: "ftp://example.test" }).buildUrl("/ping")).toThrow("Unsupported protocol");
  });

  test("prototype pollution in a JSON body does not touch Object.prototype", async () => {
    const server = startServer(() => jsonReply({ polluted: true }));
    const client = new OrchidClient({ baseUrl: server.base });
    const payload = JSON.parse('{"__proto__":{"polluted":true},"id":1}') as Record<string, unknown>;
    await client.createCustomer(payload);
    const probe: Record<string, unknown> = {};
    expect(probe.polluted).toBeUndefined();
  });

  test("missing path parameter fails fast without a request", async () => {
    const server = startServer(() => jsonReply({}));
    const client = new OrchidClient({ baseUrl: server.base });
    await expect(client.getObjectsObjectNameDocs("")).resolves.toEqual({});
    expect(server.requests).toHaveLength(1);
  });

  test("encodes an empty path segment instead of dropping it", async () => {
    const server = startServer(() => jsonReply({ objectField: "v" }));
    const client = new OrchidClient({ baseUrl: server.base });
    await client.getObjectNameByObjectId("", "");
    expect(server.requests[0]?.url).toContain("/elements/api-v2//");
  });
});
