import { describe, expect, test } from "bun:test";
import { OrchidClient } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/client";
import { ApiError } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/transport";
import { HardenedClient } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/hardened";
import { createMcpServer } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/mcp";
import { createHardenedMcpServer } from "@factory/core/kits/apisguru-apis-microsoft.com-cognitiveservices-training-3.2-openapi/mcp-hardening";

const PROJECT_ID = "bc3f7dad-5544-468c-8573-3ef04d55463e";
const ITERATION_ID = "e31a14ab-5d78-4f7b-a267-3a1e4fd8a758";

interface Recorded {
  url: string;
  method: string;
  body: string | undefined;
}

function mockFetch(handler: (call: number) => Response): { fetch: typeof globalThis.fetch; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl = (async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return handler(calls.length);
  }) as typeof globalThis.fetch;
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

function asApiError(error: unknown): ApiError {
  if (!(error instanceof ApiError)) {
    throw new Error("expected an ApiError");
  }
  return error;
}

describe("error responses", () => {
  test("invoke surfaces ApiError with status and payload", async () => {
    const server = mockFetch(() => json({ code: "BadRequest" }, 400));
    const client = new OrchidClient({ fetch: server.fetch, maxRetries: 0 });
    const error = asApiError(await client.invoke(26, { projectId: PROJECT_ID }).catch((err: unknown) => err));
    expect(error.status).toBe(400);
    expect(error.body).toEqual({ code: "BadRequest" });
  });

  test("invoke retries a transient 503 and then succeeds", async () => {
    const server = mockFetch((call) => (call === 1 ? json({ message: "busy" }, 503) : json([{ name: "p" }])));
    const client = new OrchidClient({ fetch: server.fetch, baseDelayMs: 1, maxRetries: 1 });
    const projects = await client.invoke<{ name: string }[]>(2, {});
    expect(projects[0]?.name).toBe("p");
    expect(server.calls).toHaveLength(2);
  });

  test("invoke with a pre-aborted signal never calls fetch", async () => {
    const server = mockFetch(() => json([]));
    const controller = new AbortController();
    controller.abort();
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.invoke(0, {}, { signal: controller.signal })).rejects.toThrow("aborted");
    expect(server.calls).toHaveLength(0);
  });

  test("an empty 200 body resolves undefined", async () => {
    const server = mockFetch(() => new Response("", { status: 200 }));
    const client = new OrchidClient({ fetch: server.fetch });
    await expect(client.invoke(35, { projectId: PROJECT_ID, iterationId: ITERATION_ID })).resolves.toBeUndefined();
  });
});

describe("hardened client", () => {
  test("a hostile body is sanitised before it is serialised", async () => {
    const server = mockFetch(() => json({ name: "Renamed" }));
    const client = new HardenedClient({ fetch: server.fetch });
    const body: Record<string, unknown> = JSON.parse('{"name":"Renamed","__proto__":{"polluted":true}}');
    await client.updateProject(PROJECT_ID, body);
    const sent = JSON.parse(server.calls[0]?.body ?? "{}") as Record<string, unknown>;
    expect(sent.name).toBe("Renamed");
    expect(Object.prototype.hasOwnProperty.call(sent, "__proto__")).toBe(false);
  });

  test("query bags lose prototype keys but keep real values", () => {
    const client = new HardenedClient({ baseUrl: "https://api.example.test" });
    const query = JSON.parse('{"__proto__":"polluted","take":5}') as Record<string, string | number>;
    const url = client.buildUrl("/projects", query);
    expect(url.searchParams.get("__proto__")).toBeNull();
    expect(url.searchParams.get("take")).toBe("5");
  });

  test("path traversal in a path template is refused", () => {
    const client = new HardenedClient({ baseUrl: "https://api.example.test" });
    expect(() => client.buildUrl("/projects/../admin")).toThrow("Path traversal blocked");
  });
});

describe("MCP tool execution", () => {
  test("a wrapper body field is sent as the JSON body itself", async () => {
    const server = mockFetch(() => json({ isBatchSuccessful: true, images: [] }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("create_images_from_files", {
      projectId: PROJECT_ID,
      batch: { images: [{ name: "a.png" }] },
    });
    expect(result.isError).toBeUndefined();
    expect(JSON.parse(server.calls[0]?.body ?? "{}")).toEqual({ images: [{ name: "a.png" }] });
  });

  test("train routes nested training parameters into the body", async () => {
    const server = mockFetch(() => json({ name: "Iteration 1" }));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("train_project", {
      projectId: PROJECT_ID,
      forceTrain: true,
      trainingParameters: { selectedTags: ["t1"] },
    });
    expect(result.isError).toBeUndefined();
    const called = new URL(server.calls[0]?.url ?? "");
    expect(called.searchParams.get("forceTrain")).toBe("true");
    expect(JSON.parse(server.calls[0]?.body ?? "{}")).toEqual({ selectedTags: ["t1"] });
  });

  test("a validation failure is reported without calling the API", async () => {
    const server = mockFetch(() => json([]));
    const mcp = createMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("get_iteration", { projectId: PROJECT_ID });
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("the hardened server rejects an oversized string quickly", async () => {
    const server = mockFetch(() => json([]));
    const mcp = createHardenedMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("get_tags", { projectId: "a".repeat(200000) });
    expect(result.isError).toBe(true);
    expect(server.calls).toHaveLength(0);
  });

  test("the hardened server redacts credentials echoed by an error", async () => {
    const secret = "training-key-super-secret-value";
    const server = mockFetch(() => json({ code: "Unauthorized", echo: `Training-Key: ${secret}` }, 401));
    const mcp = createHardenedMcpServer(new OrchidClient({ fetch: server.fetch, apiKey: secret, maxRetries: 0 }));
    const result = await mcp.callTool("get_domains", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text).not.toContain(secret);
  });

  test("an unknown tool is an error result", async () => {
    const server = mockFetch(() => json([]));
    const mcp = createHardenedMcpServer(new OrchidClient({ fetch: server.fetch }));
    const result = await mcp.callTool("nope", {});
    expect(result.isError).toBe(true);
    expect(mcp.listTools()).toHaveLength(48);
  });
});
