import { describe, expect, test } from "bun:test";
import { OrchidClient, type FetchLike } from "../src/client";

describe("client hardening", () => {
  test("hostile paths never escape the configured origin", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    const url = client.buildUrl("//evil.test/providers/Microsoft.Network/expressRouteCrossConnections");
    expect(url.origin).toBe("https://management.azure.com");
    expect(url.host).toBe("management.azure.com");
  });

  test("rejects non-http protocols", () => {
    const client = new OrchidClient({ baseUrl: "ftp://example.test" });
    expect(() => client.buildUrl("/providers/Microsoft.Network/expressRouteCrossConnections")).toThrow(
      "Unsupported protocol"
    );
  });

  test("rejects CRLF injection in default header values", async () => {
    const fetchImpl: FetchLike = async () => new Response("{}", { status: 200 });
    const client = new OrchidClient({
      fetch: fetchImpl,
      headers: { "X-Tenant": "value\r\nX-Injected: 1" },
    });
    await expect(client.expressRouteCrossConnectionsList({ subscriptionId: "sub" })).rejects.toThrow(
      "Invalid CRLF sequence in header value"
    );
  });
});
