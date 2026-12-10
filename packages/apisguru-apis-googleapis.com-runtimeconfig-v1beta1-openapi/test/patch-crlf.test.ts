import { describe, expect, test } from "bun:test";
import { RuntimeConfigClient, buildUrl } from "../src/client";

const CALLS: string[] = [];

const recordingFetch = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
  CALLS.push(String(input));
  const headers = new Headers(init?.headers);
  const auth = headers.get("Authorization") ?? "";
  if (/[\r\n]/.test(auth)) {
    throw new Error("CR/LF leaked into a header");
  }
  return new Response("{}", { status: 200, headers: { "Content-Type": "application/json" } });
};

function hardeningClient(extra: Record<string, string> = {}): RuntimeConfigClient {
  return new RuntimeConfigClient({
    token: "tkn",
    fetch: recordingFetch as typeof globalThis.fetch,
    headers: extra,
    maxRetries: 0,
  });
}

describe("hardening", () => {
  test("buildUrl rejects CR/LF inside a path parameter", () => {
    expect(() =>
      buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{name}", {
        name: "projects/p/configs/c\r\nX-Injected: 1",
      })
    ).toThrow("Path parameter must not contain CR or LF");
  });

  test("buildUrl rejects encoded traversal segments", () => {
    expect(() =>
      buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{name}", { name: "projects/%2e%2e/admin" })
    ).toThrow();
    expect(() =>
      buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{name}", { name: "projects/./admin" })
    ).toThrow();
  });

  test("buildUrl rejects backslash separators", () => {
    expect(() =>
      buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{name}", { name: "projects\\p" })
    ).toThrow();
  });

  test("buildUrl keeps the configured origin for well formed names", () => {
    const url = buildUrl("https://runtimeconfig.googleapis.com", "/v1beta1/{name}:watch", {
      name: "projects/p/configs/c/variables/v",
    });
    expect(new URL(url).origin).toBe("https://runtimeconfig.googleapis.com");
    expect(url.endsWith("/v1beta1/projects/p/configs/c/variables/v:watch")).toBe(true);
  });

  test("constructor headers containing CR/LF are refused before sending", async () => {
    const client = hardeningClient({ "X-Evil": "a\r\nX-Injected: 1" });
    await expect(client.getWaiter("projects/p/configs/c/waiters/w")).rejects.toThrow(
      "Refusing to send a header value containing CR or LF"
    );
  });

  test("sends the bearer token without CR/LF", async () => {
    CALLS.length = 0;
    const client = hardeningClient();
    await client.getWaiter("projects/p/configs/c/waiters/w");
    expect(CALLS[0]).toBe("https://runtimeconfig.googleapis.com/v1beta1/projects/p/configs/c/waiters/w");
  });
});
