import { describe, expect, test } from "bun:test";
import { OrchidClient, SDK_ENDPOINTS } from "../src/client";
import { MCP_TOOLS, OPERATION_SCHEMAS, createMcpServer, operationSchema, toolName } from "../src/mcp";

const BASE = "https://registry.example.com/apis/registry/v2";

interface Captured {
  url: string;
  method: string;
  headers: Headers;
  body: string | undefined;
}

function captureFetch(body = "{}", status = 200): {
  fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>;
  calls: Captured[];
} {
  const calls: Captured[] = [];
  const fetch = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
    calls.push({
      url: String(input),
      method: init?.method ?? "GET",
      headers: new Headers(init?.headers),
      body: typeof init?.body === "string" ? init.body : undefined,
    });
    return new Response(body, { status, headers: { "Content-Type": "application/json" } });
  };
  return { fetch, calls };
}

function serverWith(body = "{}"): {
  server: ReturnType<typeof createMcpServer>;
  calls: Captured[];
} {
  const mocked = captureFetch(body);
  const client = new OrchidClient({ baseUrl: BASE, fetch: mocked.fetch, maxRetries: 0 });
  return { server: createMcpServer(client), calls: mocked.calls };
}

describe("generated tool names", () => {
  test("camelCase operation ids become snake_case", () => {
    expect(toolName("getSystemInfo")).toBe("get_system_info");
    expect(toolName("listArtifactTypes")).toBe("list_artifact_types");
    expect(toolName("getArtifactMetaData")).toBe("get_artifact_metadata");
    expect(toolName("getArtifactVersionMetaDataByContent")).toBe("get_artifact_version_metadata_by_content");
    expect(toolName("searchArtifactsByContent")).toBe("search_artifacts_by_content");
  });

  test("every tool name is unique and derived from its operation id", () => {
    const names = MCP_TOOLS.map((entry) => entry.name);
    expect(new Set(names).size).toBe(names.length);
    for (const entry of MCP_TOOLS) {
      expect(entry.name).toBe(toolName(entry.operationId));
    }
  });
});

describe("generated Zod schemas", () => {
  test("one schema exists per SDK endpoint", () => {
    expect(OPERATION_SCHEMAS.length).toBe(SDK_ENDPOINTS.length);
    const ids = OPERATION_SCHEMAS.map((entry) => entry.operationId);
    expect(new Set(ids)).toEqual(new Set(SDK_ENDPOINTS.map((entry) => entry.operationId)));
  });

  test("path parameters become required, strictly typed fields", () => {
    const schema = operationSchema("getGroupById", "/groups/{groupId}");
    expect(schema.safeParse({ groupId: "g1" }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    expect(schema.safeParse({ groupId: "g1", extra: 1 }).success).toBe(false);
    expect(schema.safeParse({ groupId: "..%2fadmin" }).success).toBe(false);
  });

  test("numeric identifiers are numbers, not strings", () => {
    const schema = operationSchema("getContentById", "/ids/contentIds/{contentId}/");
    expect(schema.safeParse({ contentId: 7 }).success).toBe(true);
    expect(schema.safeParse({ contentId: "7" }).success).toBe(false);
    expect(schema.safeParse({ contentId: 1.5 }).success).toBe(false);
  });

  test("the rule placeholder is a closed enum", () => {
    const schema = operationSchema("getGlobalRuleConfig", "/admin/rules/{rule}");
    expect(schema.safeParse({ rule: "VALIDITY" }).success).toBe(true);
    expect(schema.safeParse({ rule: "COMPATIBILITY" }).success).toBe(true);
    expect(schema.safeParse({ rule: "OTHER" }).success).toBe(false);
  });

  test("paging parameters are range checked", () => {
    const schema = operationSchema("listGroups", "/groups");
    expect(schema.safeParse({}).success).toBe(true);
    expect(schema.safeParse({ limit: 10, offset: 0, order: "asc", orderby: "name" }).success).toBe(true);
    expect(schema.safeParse({ limit: 0 }).success).toBe(false);
    expect(schema.safeParse({ offset: -1 }).success).toBe(false);
    expect(schema.safeParse({ order: "sideways" }).success).toBe(false);
  });

  test("body-carrying operations require their body field", () => {
    const schema = operationSchema("createGroup", "/groups");
    expect(schema.safeParse({ body: { id: "g" } }).success).toBe(true);
    expect(schema.safeParse({}).success).toBe(false);
    const artifact = operationSchema("createArtifact", "/groups/{groupId}/artifacts");
    expect(artifact.safeParse({ groupId: "g", content: "{}" }).success).toBe(true);
    expect(artifact.safeParse({ groupId: "g" }).success).toBe(false);
  });

  test("artifact header options are accepted on content writes only", () => {
    const create = operationSchema("createArtifact", "/groups/{groupId}/artifacts");
    expect(create.safeParse({ groupId: "g", content: "x", artifactId: "a1" }).success).toBe(true);
    const read = operationSchema("getArtifactMetaData", "/groups/{groupId}/artifacts/{artifactId}/meta");
    expect(read.safeParse({ groupId: "g", artifactId: "a1", artifactId2: "x" }).success).toBe(false);
  });
});

describe("tool handlers bind validated input", () => {
  test("query parameters reach the request URL", async () => {
    const { server, calls } = serverWith(JSON.stringify({ count: 0, groups: [] }));
    const result = await server.callTool("list_groups", { limit: 2, order: "desc" });
    expect(result.isError).toBeUndefined();
    const url = new URL(calls[0]?.url ?? "");
    expect(url.pathname).toBe("/apis/registry/v2/groups");
    expect(url.searchParams.get("limit")).toBe("2");
    expect(url.searchParams.get("order")).toBe("desc");
  });

  test("numeric path parameters are encoded into the URL", async () => {
    const { server, calls } = serverWith(JSON.stringify({ content: "{}" }));
    await server.callTool("get_content_by_id", { contentId: 42 });
    expect(calls[0]?.url).toBe(`${BASE}/ids/contentIds/42/`);
  });

  test("artifact headers are sent as X-Registry headers", async () => {
    const { server, calls } = serverWith(JSON.stringify({ id: "a1" }));
    await server.callTool("create_artifact", {
      groupId: "g1",
      content: "{}",
      artifactId: "a1",
      artifactType: "AVRO",
    });
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.headers.get("X-Registry-ArtifactId")).toBe("a1");
    expect(calls[0]?.headers.get("X-Registry-ArtifactType")).toBe("AVRO");
    expect(calls[0]?.body).toBe("{}");
  });

  test("body fields are serialized as JSON", async () => {
    const { server, calls } = serverWith(JSON.stringify({ id: "g" }));
    await server.callTool("create_group", { body: { id: "g", description: "demo" } });
    expect(calls[0]?.body).toBe(JSON.stringify({ id: "g", description: "demo" }));
  });

  test("an empty successful response becomes an OK marker", async () => {
    const { server } = serverWith("");
    const result = await server.callTool("delete_artifact", { groupId: "g", artifactId: "a" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0]?.text).toBe("OK");
  });

  test("missing path parameters are rejected before any request", async () => {
    const { server, calls } = serverWith();
    const result = await server.callTool("get_group_by_id", {});
    expect(result.isError).toBe(true);
    expect(calls.length).toBe(0);
  });

  test("listTools exposes name, description and schema for every tool", () => {
    const { server } = serverWith();
    const listed = server.listTools();
    expect(listed.length).toBe(SDK_ENDPOINTS.length);
    for (const entry of listed) {
      expect(entry.name.length).toBeGreaterThan(0);
      expect(entry.description.includes(" ")).toBe(true);
      expect(typeof entry.inputSchema.safeParse).toBe("function");
    }
  });
});
