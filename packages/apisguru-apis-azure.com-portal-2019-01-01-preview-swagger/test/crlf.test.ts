import { describe, expect, test } from "bun:test";
import { PortalClient, createClient } from "../src/client";

const SUBSCRIPTION = "11111111-2222-3333-4444-555555555555";
const RESOURCE_GROUP = "testRG";
const DASHBOARD_NAME = "testDashboard";

describe("PortalClient transport hardening", () => {
  test("header injection via CRLF is rejected before the request is sent", async () => {
    const client = createClient({
      headers: { "X-Bad": "value\r\nInjected: 1" },
      fetch: async () => new Response("{}", { status: 200 }),
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("bearer tokens containing CRLF are rejected", async () => {
    const client = new PortalClient({
      token: "abc\r\nX-Injected: 1",
      fetch: async () => new Response("{}", { status: 200 }),
    });
    await expect(client.listOperations()).rejects.toThrow("Invalid CRLF sequence in header value");
  });

  test("missing path parameters are rejected", async () => {
    const client = createClient({ fetch: async () => new Response("{}", { status: 200 }) });
    await expect(client.getDashboard(SUBSCRIPTION, "", DASHBOARD_NAME)).rejects.toThrow(
      "Missing path parameter: resourceGroupName"
    );
    await expect(client.getDashboard(SUBSCRIPTION, RESOURCE_GROUP, "..")).rejects.toThrow(
      "Path traversal segment rejected"
    );
  });
});
