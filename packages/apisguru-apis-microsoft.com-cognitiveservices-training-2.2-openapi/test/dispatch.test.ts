import { describe, expect, test } from "bun:test";
import { SDK_ENDPOINTS, TrainingClient, createClient, type FetchLike } from "../src/client";
import { MCP_TOOLS, createMcpServer, createMcpTools, toolSchema } from "../src/mcp";
import { plan, run } from "../src/dispatch";

interface Recorded {
  readonly url: URL;
  readonly method: string;
  readonly headers: Headers;
  readonly body: string | null;
  readonly formKeys: readonly string[];
}

function recorder(make: (url: URL) => Response): { fetch: FetchLike; calls: Recorded[] } {
  const calls: Recorded[] = [];
  const fetchImpl: FetchLike = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    const raw = init?.body;
    let body: string | null = null;
    let formKeys: readonly string[] = [];
    if (typeof raw === "string") {
      body = raw;
    } else if (raw instanceof FormData) {
      formKeys = [...raw.keys()];
    }
    calls.push({
      url,
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body,
      formKeys,
    });
    return make(url);
  };
  return { fetch: fetchImpl, calls };
}

function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", ...headers },
  });
}

async function caught(promise: Promise<unknown>): Promise<unknown> {
  try {
    await promise;
    return null;
  } catch (error) {
    return error;
  }
}

const BASE = "https://api.test/customvision/v2.2/Training";

describe("dispatch: table-driven routing", () => {
  test("plan splits path, query and body fields of a row", () => {
    const update = plan("UpdateProject", { projectId: "p1", project: { name: "x" } });
    expect(update.method).toBe("PATCH");
    expect(update.path).toBe("/projects/{projectId}");
    expect(update.pathParams).toEqual({ projectId: "p1" });
    expect(update.query).toEqual({});
    expect(update.body).toEqual({ name: "x" });

    const tagged = plan("GetTaggedImages", {
      projectId: "p1",
      tagIds: ["t1"],
      take: 5,
      iterationId: "it1",
    });
    expect(tagged.pathParams).toEqual({ projectId: "p1" });
    expect(tagged.query).toEqual({ tagIds: ["t1"], take: 5, iterationId: "it1" });
    expect(tagged.body).toBeUndefined();
  });

  test("plan decodes the multipart image of an upload row", () => {
    const upload = plan("CreateImagesFromData", {
      projectId: "p1",
      imageData: "iVBORw==",
      tagIds: ["t1"],
    });
    expect(upload.body instanceof FormData).toBe(true);
    expect(upload.query).toEqual({ tagIds: ["t1"] });
  });

  test("an unknown operation id is refused", () => {
    expect(() => plan("DoesNotExist", {})).toThrow("Unknown operation");
    expect(() => toolSchema("DoesNotExist")).toThrow("Unknown operation");
  });

  test("run dispatches through the SDK and returns the parsed body", async () => {
    const { fetch, calls } = recorder(() => json({ id: "p1" }));
    const client = createClient({ fetch, baseUrl: BASE });
    const result = await run(client, "GetProject", { projectId: "p1" });
    expect(result).toEqual({ id: "p1" });
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.pathname).toBe("/customvision/v2.2/Training/projects/p1");
  });

  test("request forwards method, template, query and body", async () => {
    const { fetch, calls } = recorder(() => json({ ok: true }));
    const client = new TrainingClient({ fetch, baseUrl: BASE });
    await client.request(
      "POST",
      "/projects/{projectId}/tags",
      { projectId: "p1" },
      { name: "a" },
      { x: 1 }
    );
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.searchParams.get("name")).toBe("a");
    expect(calls[0]?.body).toBe(JSON.stringify({ x: 1 }));
  });
});

describe("dispatch: error and edge responses", () => {
  test("an error status surfaces as an ApiError through the MCP handler", async () => {
    const { fetch } = recorder(() => json({ message: "boom" }, 500));
    const server = createMcpServer(new TrainingClient({ fetch, maxRetries: 0 }));
    const result = await server.callTool("get_projects", {});
    expect(result.isError).toBe(true);
    expect(result.content[0]?.text.startsWith("500:")).toBe(true);
  });

  test("optional query parameters are omitted when they are not given", async () => {
    const { fetch, calls } = recorder(() => json([]));
    const server = createMcpServer(new TrainingClient({ fetch }));
    await server.callTool("get_tagged_images", { projectId: "p1" });
    expect(calls[0]?.url.search).toBe("");
  });

  test("an empty id list is rejected by the schema", async () => {
    const { fetch, calls } = recorder(() => json({}));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const result = await server.callTool("delete_prediction", { projectId: "p1", ids: [] });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("an oversized identifier is rejected before any request", async () => {
    const { fetch, calls } = recorder(() => json([]));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const result = await server.callTool("get_tags", { projectId: "a".repeat(300) });
    expect(result.isError).toBe(true);
    expect(calls).toHaveLength(0);
  });

  test("an empty body response resolves to an ok tool result", async () => {
    const { fetch } = recorder(() => new Response(null, { status: 204 }));
    const server = createMcpServer(new TrainingClient({ fetch }));
    const result = await server.callTool("delete_image_regions", {
      projectId: "p1",
      regionIds: ["r1"],
    });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("ok");
  });
});

describe("MCP catalogue: generated schemas", () => {
  test("every tool schema requires each of the row's path parameters", () => {
    for (const tool of MCP_TOOLS) {
      const placeholders = [...tool.path.matchAll(/\{([^}]+)\}/g)].map((match) => match[1] ?? "");
      const full: Record<string, string> = {};
      for (const name of placeholders) {
        full[name] = "p1";
      }
      for (const name of placeholders) {
        const missing: Record<string, string> = { ...full };
        delete missing[name];
        expect(tool.inputSchema.safeParse(missing).success).toBe(false);
      }
      expect(tool.inputSchema.safeParse({ ...full, unexpected: true }).success).toBe(false);
      if (placeholders.length === 0 && tool.name === "get_domains") {
        expect(tool.inputSchema.safeParse({}).success).toBe(true);
      }
    }
  });

  test("tool names are the snake_case operation ids and are unique", () => {
    const names = MCP_TOOLS.map((tool) => tool.name);
    expect(names).toContain("get_image_region_proposals");
    expect(new Set(names).size).toBe(names.length);
    expect(MCP_TOOLS).toHaveLength(SDK_ENDPOINTS.length);
  });

  test("toolSchema returns a schema per operation", () => {
    expect(toolSchema("CreateTag").safeParse({ projectId: "p1", name: "t" }).success).toBe(true);
    expect(toolSchema("CreateTag").safeParse({ projectId: "p1" }).success).toBe(false);
  });

  test("createMcpTools binds handlers to the given client", async () => {
    const { fetch, calls } = recorder(() => json([{ id: "d1" }]));
    const tools = createMcpTools(new TrainingClient({ fetch, baseUrl: BASE }));
    const tool = tools.find((entry) => entry.name === "get_domains");
    const result = await tool?.handler({});
    expect(result?.isError).toBeUndefined();
    expect(calls[0]?.url.pathname).toBe("/customvision/v2.2/Training/domains");
  });

  test("a path traversal in a tool input is refused before the request", async () => {
    const { fetch, calls } = recorder(() => json([]));
    const client = new TrainingClient({ fetch, baseUrl: BASE });
    const error = await caught(run(client, "GetProject", { projectId: "../secret" }));
    expect(String(error)).toContain("Unsafe path parameter");
    expect(calls).toHaveLength(0);
  });
});
