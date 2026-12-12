import { describe, expect, test } from "bun:test";
import { CloudFrontApiError, CloudFrontClient } from "../src/client";
import { callTool, findTool } from "../src/mcp";
import { type ChaosServer, hang, startChaosServer } from "./chaos-mock";

async function withServer(run: (server: ChaosServer) => Promise<void>): Promise<void> {
  const server = startChaosServer();
  try {
    await run(server);
  } finally {
    await server.stop();
  }
}

function clientFor(server: ChaosServer, overrides: Partial<ConstructorParameters<typeof CloudFrontClient>[0]> = {}): CloudFrontClient {
  return new CloudFrontClient({ baseUrl: server.url, maxRetries: 1, timeoutMs: 2_000, ...overrides });
}

describe("chaos: MCP dispatch under failure", () => {
  test("MCP tool retries a 503 and returns the eventual body", async () => {
    await withServer(async (server) => {
      server.setHandler((_request, index) => (index === 0 ? new Response("busy", { status: 503 }) : undefined));
      const client = clientFor(server);

      const result = await callTool("GetPublicKey2017_10_30", { Id: "K1" }, client);

      expect(result).toBe("<Ok/>");
      expect(server.requestCount()).toBe(2);
      expect(server.requests[1]?.path).toBe("/2017-10-30/public-key/K1");
    });
  }, 10_000);

  test("MCP tool surfaces a CloudFrontApiError for a permanent 404", async () => {
    await withServer(async (server) => {
      server.setHandler(() => new Response("<Error><Code>NoSuchDistribution</Code></Error>", { status: 404 }));
      const client = clientFor(server);

      const error = await callTool("GetDistribution2017_10_30", { Id: "missing" }, client).catch(
        (caught: unknown) => caught
      );

      expect(error).toBeInstanceOf(CloudFrontApiError);
      expect((error as CloudFrontApiError).status).toBe(404);
      expect(server.requestCount()).toBe(1);
    });
  }, 10_000);

  test("MCP tool with an If-Match input forwards the header to the wire", async () => {
    await withServer(async (server) => {
      const client = clientFor(server, { maxRetries: 0 });

      await callTool("DeletePublicKey2017_10_30", { Id: "K1", "If-Match": "ETAG123" }, client);

      const request = server.lastRequest();
      expect(request.method).toBe("DELETE");
      expect(request.headers.get("If-Match")).toBe("ETAG123");
    });
  }, 10_000);

  test("MCP schema rejects hostile input before any network call", async () => {
    await withServer(async (server) => {
      const client = clientFor(server, { maxRetries: 0 });

      await expect(
        callTool("GetDistribution2017_10_30", { Id: "bad\nid" }, client)
      ).rejects.toThrow();
      expect(findTool("UpdatePublicKey2017_10_30")?.inputSchema.safeParse({ Id: "K1" }).success).toBe(false);
      expect(server.requestCount()).toBe(0);
    });
  }, 10_000);

  test("MCP tool times out against a hanging server", async () => {
    await withServer(async (server) => {
      server.setHandler(() => hang());
      const client = clientFor(server, { timeoutMs: 25, maxRetries: 0 });

      await expect(callTool("ListDistributions2017_10_30", {}, client)).rejects.toThrow();
    });
  }, 10_000);

  test("MCP tool accepts the tagging fragment operations against the mock", async () => {
    await withServer(async (server) => {
      const client = clientFor(server, { maxRetries: 0 });
      const arn = "arn:aws:cloudfront::123456789012:distribution/E1";

      await callTool("TagResource2017_10_30", { Resource: arn, Operation: "Tag", body: "<Tags/>" }, client);
      await callTool("UntagResource2017_10_30", { Resource: arn, Operation: "Untag", body: "<TagKeys/>" }, client);

      expect(server.requestCount()).toBe(2);
      expect(server.requests[0]?.url).toContain("Operation=Tag");
      expect(server.requests[1]?.url).toContain("Operation=Untag");
    });
  }, 10_000);
});
