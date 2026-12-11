import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import {
  ApiError,
  MCP_TOOLS,
  SDK_ENDPOINTS,
  TraccarClient,
  createMcpServer,
} from "../src/index";

interface Recorded {
  method: string;
  path: string;
  search: string;
  body: string;
  authorization: string | null;
  contentType: string | null;
}

const recorded: Recorded[] = [];
let server: ReturnType<typeof Bun.serve>;
let baseUrl = "";
const devices = new Map<number, Record<string, unknown>>([
  [1, { id: 1, name: "van", uniqueId: "111" }],
  [2, { id: 2, name: "truck", uniqueId: "222" }],
]);

function lastRecorded(): Recorded {
  const entry = recorded[recorded.length - 1];
  if (!entry) throw new Error("no request recorded");
  return entry;
}

function readBody(init: RequestInit | undefined): string {
  return typeof init?.body === "string" ? init.body : "";
}

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const url = new URL(request.url);
      const method = request.method.toUpperCase();
      const path = url.pathname.replace(/^\/api/, "");
      recorded.push({
        method,
        path,
        search: url.search,
        body: request.body ? await request.text() : "",
        authorization: request.headers.get("authorization"),
        contentType: request.headers.get("content-type"),
      });

      if (path === "/session" && method === "POST") {
        return Response.json({ id: 7, email: "user@example.com" });
      }
      if (path === "/session" && method === "DELETE") {
        return new Response(null, { status: 204 });
      }
      if (path === "/server") {
        return Response.json({ id: 1, version: "5.6" });
      }
      if (path === "/positions") {
        return Response.json([{ id: 9, latitude: 1.5, longitude: 2.5 }]);
      }
      if (path === "/notifications/test") {
        return new Response(null, { status: 204 });
      }
      if (path === "/devices" && method === "GET") {
        return Response.json([...devices.values()]);
      }
      if (path === "/devices" && method === "POST") {
        return Response.json({ id: 3, name: "new" });
      }
      const deviceMatch = /^\/devices\/(\d+)$/.exec(path);
      if (deviceMatch) {
        const id = Number(deviceMatch[1]);
        if (method === "DELETE") {
          devices.delete(id);
          return new Response(null, { status: 204 });
        }
        const entity = devices.get(id);
        if (!entity) return new Response("Not Found", { status: 404 });
        return Response.json(entity);
      }
      return new Response("Unhandled", { status: 500 });
    },
  });
  baseUrl = `http://127.0.0.1:${server.port}/api`;
});

afterAll(() => {
  server.stop(true);
});

describe("TraccarClient", () => {
  test("lists devices with serialized query parameters", async () => {
    const client = new TraccarClient({ baseUrl });
    const result = await client.listDevices({ all: true, userId: 4, uniqueId: ["111", "222"] });
    expect(result.length).toBe(2);
    const request = lastRecorded();
    expect(request.method).toBe("GET");
    expect(request.path).toBe("/devices");
    const params = new URLSearchParams(request.search);
    expect(params.get("all")).toBe("true");
    expect(params.get("userId")).toBe("4");
    expect(params.getAll("uniqueId")).toEqual(["111", "222"]);
  });

  test("sends a JSON body and content type when creating entities", async () => {
    const client = new TraccarClient({ baseUrl });
    const created = await client.createDevice({ name: "new" });
    expect(created).toEqual({ id: 3, name: "new" });
    const request = lastRecorded();
    expect(request.method).toBe("POST");
    expect(request.contentType).toBe("application/json");
    expect(JSON.parse(request.body)).toEqual({ name: "new" });
  });

  test("returns undefined for 204 responses and throws ApiError for failures", async () => {
    const client = new TraccarClient({ baseUrl });
    await expect(client.deleteDevice(1)).resolves.toBeUndefined();
    await expect(client.updateDevice(99, { name: "gone" })).rejects.toBeInstanceOf(ApiError);
    try {
      await client.updateDevice(99, { name: "gone" });
    } catch (error) {
      expect(error instanceof ApiError ? error.status : 0).toBe(404);
    }
  });

  test("attaches basic auth and form-encodes the session request", async () => {
    const client = new TraccarClient({ baseUrl, email: "user@example.com", password: "secret" });
    const user = await client.createSession("user@example.com", "secret");
    expect(user).toEqual({ id: 7, email: "user@example.com" });
    const request = lastRecorded();
    expect(request.authorization).toBe(`Basic ${btoa("user@example.com:secret")}`);
    expect(request.contentType).toBe("application/x-www-form-urlencoded");
    expect(new URLSearchParams(request.body).get("email")).toBe("user@example.com");
  });

  test("aborts requests that exceed the configured timeout", async () => {
    const slow = Bun.serve({
      port: 0,
      async fetch() {
        await Bun.sleep(150);
        return Response.json({ ok: true });
      },
    });
    try {
      const client = new TraccarClient({ baseUrl: `http://127.0.0.1:${slow.port}/api`, timeoutMs: 20 });
      await expect(client.getServer()).rejects.toBeInstanceOf(Error);
    } finally {
      slow.stop(true);
    }
  });
});

describe("MCP tools", () => {
  test("exposes a tool for every SDK endpoint", () => {
    const sdkKeys = new Set(SDK_ENDPOINTS.map((entry) => `${entry.method} ${entry.path}`));
    const toolKeys = new Set(MCP_TOOLS.map((entry) => `${entry.method.toUpperCase()} ${entry.path}`));
    expect(toolKeys.size).toBe(sdkKeys.size);
    for (const key of sdkKeys) expect(toolKeys.has(key)).toBe(true);
  });

  test("every tool has a Zod input schema with safeParse and a handler", () => {
    for (const entry of MCP_TOOLS) {
      expect(typeof entry.inputSchema.safeParse).toBe("function");
      expect(typeof entry.handler).toBe("function");
    }
  });

  test("handlers call the SDK and reject invalid input", async () => {
    const client = new TraccarClient({ baseUrl });
    const mcp = createMcpServer(client);
    const positions = mcp.tools.find((entry) => entry.name === "list_positions");
    expect(positions).toBeDefined();
    const ok = await mcp.callTool("list_positions", { deviceId: 2 });
    expect(ok.isError).toBeUndefined();
    expect(lastRecorded().path).toBe("/positions");
    expect(lastRecorded().search).toContain("deviceId=2");

    const bad = await mcp.callTool("list_positions", { deviceId: "not-a-number" });
    expect(bad.isError).toBe(true);

    const unknown = await mcp.callTool("does_not_exist", {});
    expect(unknown.isError).toBe(true);
  });

  test("handler surfaces API errors as error results", async () => {
    const client = new TraccarClient({ baseUrl });
    const mcp = createMcpServer(client);
    const result = await mcp.callTool("update_device", { id: 99, body: { name: "gone" } });
    expect(result.isError).toBe(true);
    const first = result.content[0];
    expect(first ? first.text.startsWith("404") : false).toBe(true);
  });
});
