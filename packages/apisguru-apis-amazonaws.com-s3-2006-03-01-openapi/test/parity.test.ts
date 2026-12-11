import { describe, expect, test } from "bun:test";
import { S3Client, SDK_ENDPOINTS } from "../src/client";
import { createMcpServer } from "../src/mcp";

interface Captured {
  url: string;
  method: string;
}

function countingClient(): { client: S3Client; calls: Captured[] } {
  const calls: Captured[] = [];
  const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = input instanceof Request ? input : new Request(input, init);
    calls.push({ url: request.url, method: request.method });
    return new Response("<ok/>", { status: 200 });
  }) as typeof fetch;
  return { client: new S3Client({ baseUrl: "https://s3.amazonaws.com", fetch: fakeFetch }), calls };
}

describe("endpoint parity execution", () => {
  test("every SDK endpoint resolves to a URL", () => {
    const { client } = countingClient();
    for (const endpoint of SDK_ENDPOINTS) {
      const url = client.url(endpoint.operationId as never, {
        pathParams: { Bucket: "bucket", Key: "key" },
      });
      expect(url.toString()).toContain("https://s3.amazonaws.com/");
    }
  });

  test("every MCP tool is registered on the server", () => {
    const { client } = countingClient();
    const server = createMcpServer({ client });
    expect(server.tools.length).toBe(SDK_ENDPOINTS.length);
    expect(server.listTools().length).toBe(SDK_ENDPOINTS.length);
  });
});
