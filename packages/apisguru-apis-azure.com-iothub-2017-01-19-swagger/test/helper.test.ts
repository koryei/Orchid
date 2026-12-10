import { describe, expect, test } from "bun:test";
import { json, mockFetch } from "./http-mock";

describe("http mock helper", () => {
  test("records method, URL and headers of each request", async () => {
    const { fetch, calls } = mockFetch(() => json({ ok: true }));
    const response = await fetch("https://management.azure.com/providers/Microsoft.Devices/operations", {
      method: "GET",
      headers: { Authorization: "Bearer abc" },
    });
    expect(await response.json()).toEqual({ ok: true });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer abc");
  });

  test("json builds responses with status and extra headers", async () => {
    const response = json({ error: "rate" }, 429, { "Retry-After": "1" });
    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("1");
    expect(await response.json()).toEqual({ error: "rate" });
  });
});
