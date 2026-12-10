import { describe, expect, it } from "bun:test";
import { DEFAULT_BASE_URL, OrchidClient } from "../src/index";

describe("client configuration", () => {
  it("defaults to the Azure Resource Manager endpoint and normalises base URLs", () => {
    const client = new OrchidClient();
    expect(client.baseUrl).toBe(DEFAULT_BASE_URL);
    expect(DEFAULT_BASE_URL).toBe("https://management.azure.com");

    const trailing = new OrchidClient({ baseUrl: "https://management.azure.com/" });
    const url = trailing.buildUrl("/subscriptions/sub/providers/Microsoft.Web/sites", {
      "api-version": "2016-08-01",
    });
    expect(url.href).toBe(
      "https://management.azure.com/subscriptions/sub/providers/Microsoft.Web/sites?api-version=2016-08-01"
    );
  });

  it("rejects absolute cross-origin paths and unsupported protocols", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com" });
    expect(() => client.buildUrl("https://evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => client.buildUrl("//evil.test/steal")).toThrow("URL origin mismatch (SSRF blocked)");
    expect(() => new OrchidClient({ baseUrl: "ftp://management.azure.com" }).buildUrl("/sites")).toThrow(
      "Unsupported protocol: ftp:"
    );
  });
});
