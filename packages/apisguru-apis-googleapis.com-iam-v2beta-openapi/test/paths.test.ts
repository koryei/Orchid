import { describe, expect, test } from "bun:test";
import { OrchidClient, encodePathValue, type FetchLike } from "../src/client";

describe("path encoding", () => {
  test("preserves / separators and pre-encoded sequences", () => {
    expect(encodePathValue("operations/abc")).toBe("operations/abc");
    expect(encodePathValue("policies/a.com%2Fprojects%2Fp/denypolicies/d")).toBe(
      "policies/a.com%2Fprojects%2Fp/denypolicies/d"
    );
    expect(encodePathValue("a b/c#d?e")).toBe("a%20b/c%23d%3Fe");
  });

  test("rejects empty values and control characters", () => {
    expect(() => encodePathValue("")).toThrow("must not be empty");
    expect(() => encodePathValue("a\rb")).toThrow("control characters");
  });

  test("buildUrl fills every template parameter", () => {
    const client = new OrchidClient({ baseUrl: "https://iam.googleapis.com/" });
    const url = client.buildUrl(
      "/v2beta/{parent}",
      { parent: "policies/x/denypolicies" },
      { alt: "json" }
    );
    expect(url.toString()).toBe("https://iam.googleapis.com/v2beta/policies/x/denypolicies?alt=json");
  });

  test("common Google query parameters are forwarded verbatim", async () => {
    const seen: string[] = [];
    const fetchImpl: FetchLike = async (input) => {
      seen.push(String(input));
      return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
    };
    const client = new OrchidClient({ fetch: fetchImpl });
    await client.getOperation("operations/abc", {
      common: { alt: "json", prettyPrint: true, "$.xgafv": "2", quotaUser: "quota" },
    });
    const url = new URL(seen[0] ?? "");
    expect(url.searchParams.get("alt")).toBe("json");
    expect(url.searchParams.get("prettyPrint")).toBe("true");
    expect(url.searchParams.get("$.xgafv")).toBe("2");
    expect(url.searchParams.get("quotaUser")).toBe("quota");
  });

  test("aborts in-flight SDK requests through the caller signal", async () => {
    const controller = new AbortController();
    const fetchImpl: FetchLike = (_input, init) =>
      new Promise<Response>((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
        setTimeout(() => controller.abort(), 1);
      });
    const client = new OrchidClient({ fetch: fetchImpl, maxRetries: 0 });
    await expect(
      client.getOperation("operations/abc", { signal: controller.signal })
    ).rejects.toThrow("aborted");
  });
});
