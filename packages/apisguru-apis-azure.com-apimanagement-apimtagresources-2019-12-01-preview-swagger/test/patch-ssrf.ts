/**
 * Injection-containment suite: path traversal, query-string injection,
 * prototype pollution, CRLF header injection and origin pinning (SSRF guard).
 */
import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { okFetch } from "./fixtures";

describe("injection containment", () => {
  test("path traversal and query injection stay inside their segments", async () => {
    const calls: string[] = [];
    const client = new OrchidClient({ fetch: okFetch(calls), subscriptionId: "subid" });
    await client.tagResourceListByService({
      resourceGroupName: "../../etc",
      serviceName: "svc?x=1#frag",
      filter: "name eq 'a&b=c'",
    });
    const url = new URL(calls[0] ?? "");
    expect(url.pathname).toContain("/resourceGroups/..%2F..%2Fetc/");
    expect(url.pathname).toContain("/service/svc%3Fx%3D1%23frag/tagResources");
    expect(url.searchParams.get("$filter")).toBe("name eq 'a&b=c'");
    expect(url.hash).toBe("");
  });

  test("prototype pollution keys are treated as ordinary query values", () => {
    const client = new OrchidClient({ subscriptionId: "subid" });
    const query: Record<string, string | number> = Object.create(null);
    query["__proto__"] = "polluted";
    query["constructor"] = 1;
    const url = client.buildUrl("/tagResources", query);
    expect(url.searchParams.get("__proto__")).toBe("polluted");
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, "polluted")).toBe(false);
  });

  test("rejects CRLF header injection", async () => {
    const client = new OrchidClient({
      fetch: okFetch([]),
      subscriptionId: "subid",
      headers: { "X-Test": "value\r\nX-Evil: 1" },
      maxRetries: 0,
    });
    await expect(
      client.tagResourceListByService({ resourceGroupName: "rg1", serviceName: "svc" })
    ).rejects.toThrow("Invalid CRLF sequence");
  });

  test("pins requests to the configured origin (SSRF guard)", () => {
    const client = new OrchidClient({ baseUrl: "https://management.azure.com", subscriptionId: "subid" });
    expect(client.buildUrl("/tagResources").origin).toBe("https://management.azure.com");
    expect(() => client.buildUrl("//evil.test/tagResources")).toThrow("URL origin mismatch");
    const insecure = new OrchidClient({ baseUrl: "ftp://example.test", subscriptionId: "subid" });
    expect(() => insecure.buildUrl("/tagResources")).toThrow("Unsupported protocol");
  });
});
