import { afterEach, describe, expect, test } from "bun:test";
import { ApiError } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { jsonResponse, mockClient, startMockServer, wait, type MockServer } from "./chaos-helpers";

const servers: MockServer[] = [];

afterEach(() => {
  while (servers.length > 0) {
    servers.pop()?.stop();
  }
});

function serve(handler: Parameters<typeof startMockServer>[0]): MockServer {
  const server = startMockServer(handler);
  servers.push(server);
  return server;
}

describe("chaos: timeouts, aborts and payload corruption", () => {
  test("aborts a hanging request through the per-attempt timeout", async () => {
    const server = serve(async () => {
      await wait(200);
      return jsonResponse({ results: [] });
    });
    const client = mockClient(server.url, { maxRetries: 0, timeoutMs: 20 });
    const error = await client.fetchFields().catch((err: unknown) => err);
    expect(error instanceof Error).toBe(true);
    expect(error instanceof ApiError).toBe(false);
  });

  test("forwarding an abort signal while the server hangs rejects promptly", async () => {
    const server = serve(async () => {
      await wait(200);
      return jsonResponse({ results: [] });
    });
    const controller = new AbortController();
    const client = mockClient(server.url, { maxRetries: 0, timeoutMs: 5_000 });
    const pending = client.fetchFields({}, { signal: controller.signal });
    setTimeout(() => controller.abort(), 10);
    await expect(pending).rejects.toThrow();
  });

  test("rejects immediately when the caller signal is already aborted", async () => {
    const server = serve(() => jsonResponse({ results: [] }));
    const controller = new AbortController();
    controller.abort();
    const client = mockClient(server.url);
    await expect(client.fetchFields({}, { signal: controller.signal })).rejects.toThrow();
    expect(server.calls).toHaveLength(0);
  });

  test("rejects malformed JSON returned with a 200 status", async () => {
    const server = serve(() => new Response("{not-json", { status: 200 }));
    const client = mockClient(server.url);
    await expect(client.fetchFields()).rejects.toThrow("Malformed JSON response");
  });

  test("rejects truncated JSON in a retried POST body", async () => {
    const server = serve((_request, call) =>
      call === 1 ? jsonResponse({ message: "busy" }, 429, { "Retry-After": "0" }) : new Response("{\"id\":", { status: 200 })
    );
    const client = mockClient(server.url);
    await expect(client.fetchUploadStatuses({ ids: ["a"] })).rejects.toThrow("Malformed JSON response");
  });

  test("returns undefined for an empty 204 body", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    const client = mockClient(server.url);
    await expect(client.fetchFields()).resolves.toBeUndefined();
  });

  test("chunkedUpload accepts an empty 204 response", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    const client = mockClient(server.url);
    await expect(
      client.chunkedUpload("upload-1", new Uint8Array([1, 2, 3]), { contentRange: "bytes 0-2/3" })
    ).resolves.toBeUndefined();
    expect(server.calls[0]?.method).toBe("PUT");
    expect(server.calls[0]?.headers.get("Content-Range")).toBe("bytes 0-2/3");
  });

  test("binary download of an empty 204 yields a zero-length body", async () => {
    const server = serve(() => new Response(null, { status: 204 }));
    const client = mockClient(server.url);
    const response = await client.fetchExportContentsById("export-1");
    expect(response.status).toBe(204);
    expect(response.body.byteLength).toBe(0);
    expect(response.contentRange).toBeNull();
  });

  test("network failures are retried before being rethrown", async () => {
    let attempts = 0;
    const client = mockClient("http://127.0.0.1:1", {
      maxRetries: 1,
      fetch: async () => {
        attempts += 1;
        throw new TypeError("connection reset");
      },
    });
    await expect(client.fetchFields()).rejects.toThrow("connection reset");
    expect(attempts).toBe(2);
  });

  test("MCP tool reports a malformed JSON payload as an error result", async () => {
    const server = serve(() => new Response("<html>oops</html>", { status: 200 }));
    const mcp = createMcpServer(mockClient(server.url));
    const result = await mcp.callTool("fetch_fields", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).toContain("Malformed JSON response");
  });
});
