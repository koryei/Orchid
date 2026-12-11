import { describe, expect, it } from "bun:test";
import { ApiError, AppHubClient, callTool, createClient } from "../src/index";

const BASE = "https://apphub.example.test";

interface Recorded {
  method: string;
  url: string;
  headers: Headers;
  body: string | undefined;
}

type Responder = (req: Recorded, call: number) => Response | Promise<Response>;

function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "Content-Type": "application/json" },
    ...init,
  });
}

function mockFetch(responder: Responder): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const req: Recorded = {
      method: init?.method ?? "GET",
      url: String(input),
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    };
    calls.push(req);
    return responder(req, calls.length);
  };
  return { fetch: fetchImpl as typeof globalThis.fetch, calls };
}

describe("chaos: malformed and empty payloads", () => {
  it("rejects malformed JSON on a 200 response", async () => {
    const { fetch } = mockFetch(() => new Response('{"applications":[', { status: 200 }));
    const client = createClient({ baseUrl: BASE, fetch });

    const error = await client
      .listApplications({ parent: "projects/p" })
      .catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).message).toContain("Malformed JSON");
    expect((error as ApiError).status).toBe(200);
  });

  it("keeps raw text for malformed JSON on an error response", async () => {
    const { fetch } = mockFetch(() => new Response("<html>upstream error</html>", { status: 500 }));
    const client = createClient({ baseUrl: BASE, fetch, maxRetries: 0 });

    const error = await client.listLocations({ name: "projects/p" }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(500);
    expect((error as ApiError).message).toBe("HTTP 500");
  });

  it("returns an empty object for an empty 204 response", async () => {
    const { fetch } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: BASE, fetch });

    const result = await client.deleteServiceProjectAttachment({ name: "projects/p/attachments/a" });

    expect(result).toEqual({});
  });

  it("returns an empty object for a 200 with an empty body", async () => {
    const { fetch } = mockFetch(() => new Response("", { status: 200 }));
    const client = createClient({ baseUrl: BASE, fetch });

    const result = await client.cancelOperation({ name: "projects/p/operations/op-1" });

    expect(result).toEqual({});
  });

  it("does not send a body for a DELETE even when one is supplied", async () => {
    const { fetch, calls } = mockFetch(() => new Response(null, { status: 204 }));
    const client = createClient({ baseUrl: BASE, fetch });

    await client.deleteServiceProjectAttachment(
      { name: "projects/p/attachments/a" },
      { timeoutMs: 1000 },
    );

    expect(calls[0]?.method).toBe("DELETE");
    expect(calls[0]?.body).toBeUndefined();
    expect(calls[0]?.headers.get("Content-Type")).toBeNull();
  });

  it("sends an empty JSON object body for a POST with default arguments", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    await client.detachServiceProjectAttachment({ name: "projects/p" });

    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.body).toBe("{}");
    expect(calls[0]?.headers.get("Content-Type")).toBe("application/json");
  });
});

describe("chaos: OAuth refresh races", () => {
  it("single-flights concurrent token refreshes", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    let issued = 0;
    const client = new AppHubClient({
      baseUrl: BASE,
      fetch,
      token: async () => {
        issued += 1;
        await new Promise((resolve) => setTimeout(resolve, 5));
        return `token-${issued}`;
      },
    });

    await Promise.all(Array.from({ length: 8 }, () => client.listLocations({ name: "projects/p" })));

    expect(issued).toBe(1);
    expect(calls).toHaveLength(8);
    for (const call of calls) {
      expect(call.headers.get("Authorization")).toBe("Bearer token-1");
    }
  });

  it("refreshes again for a later request after the shared token settles", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    let issued = 0;
    const client = new AppHubClient({
      baseUrl: BASE,
      fetch,
      token: async () => {
        issued += 1;
        return `token-${issued}`;
      },
    });

    await client.listLocations({ name: "projects/p" });
    await client.listLocations({ name: "projects/p" });

    expect(issued).toBe(2);
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer token-1");
    expect(calls[1]?.headers.get("Authorization")).toBe("Bearer token-2");
  });

  it("clears the in-flight refresh after a provider rejection", async () => {
    const { fetch } = mockFetch(() => jsonResponse({}));
    let attempts = 0;
    const client = new AppHubClient({
      baseUrl: BASE,
      fetch,
      token: async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("refresh failed");
        return "token-ok";
      },
    });

    const first = await client.listLocations({ name: "projects/p" }).catch((err: unknown) => err);
    expect((first as Error).message).toBe("refresh failed");

    const second = await client.listLocations({ name: "projects/p" });
    expect(second).toEqual({});
    expect(attempts).toBe(2);
  });

  it("does not leak a stale token when one refresh fails during a race", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    let issued = 0;
    const client = new AppHubClient({
      baseUrl: BASE,
      fetch,
      token: async () => {
        issued += 1;
        if (issued === 1) {
          await new Promise((resolve) => setTimeout(resolve, 2));
          throw new Error("revoked");
        }
        return `fresh-${issued}`;
      },
    });

    const results = await Promise.all(
      Array.from({ length: 4 }, () => client.listLocations({ name: "projects/p" }).catch(() => "failed")),
    );

    expect(results.filter((r) => r === "failed")).toHaveLength(4);
    expect(calls).toHaveLength(0);

    await client.listLocations({ name: "projects/p" });
    expect(calls[0]?.headers.get("Authorization")).toBe("Bearer fresh-2");
  });

  it("uses a static token for every request without refreshing", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch, token: "ya29.static" });

    await Promise.all(Array.from({ length: 3 }, () => client.listLocations({ name: "projects/p" })));

    expect(calls.map((c) => c.headers.get("Authorization"))).toEqual([
      "Bearer ya29.static",
      "Bearer ya29.static",
      "Bearer ya29.static",
    ]);
  });
});

describe("chaos: MCP tool edge cases", () => {
  it("accepts an empty object body for a no-argument tool", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    const result = await callTool(client, "cancel_operation", { name: "projects/p/operations/op-1" });

    expect(result).toEqual({});
    expect(calls[0]?.body).toBe("{}");
  });

  it("rejects a bad requestId UUID before hitting the network", async () => {
    const { fetch, calls } = mockFetch(() => jsonResponse({}));
    const client = createClient({ baseUrl: BASE, fetch });

    const error = await callTool(client, "delete_service_project_attachment", {
      name: "projects/p/attachments/a",
      requestId: "not-a-uuid",
    }).catch((err: unknown) => err);

    expect(error).toBeInstanceOf(Error);
    expect(calls).toHaveLength(0);
  });

  it("retries a 503 inside a tool handler", async () => {
    const { fetch, calls } = mockFetch((_req, call) =>
      call === 1 ? new Response("{}", { status: 503 }) : jsonResponse({ permissions: ["apphub.applications.get"] }),
    );
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1 });

    const result = await callTool(client, "test_iam_permissions", {
      resource: "projects/p/locations/global/applications/a1",
      body: { permissions: ["apphub.applications.get"] },
    });

    expect(result).toEqual({ permissions: ["apphub.applications.get"] });
    expect(calls).toHaveLength(2);
  });

  it("surfaces a 429 exhaustion through the tool layer", async () => {
    const { fetch, calls } = mockFetch(() => new Response("{}", { status: 429 }));
    const client = createClient({ baseUrl: BASE, fetch, baseDelayMs: 1, maxRetries: 1 });

    const error = await callTool(client, "list_locations", { name: "projects/p" }).catch(
      (err: unknown) => err,
    );

    expect((error as ApiError).status).toBe(429);
    expect(calls).toHaveLength(2);
  });
});
