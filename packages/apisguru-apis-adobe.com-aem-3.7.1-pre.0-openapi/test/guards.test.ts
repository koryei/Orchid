import { describe, expect, test } from "bun:test";
import { AemClient, createClient } from "../src/client";
import { createMcpTools } from "../src/mcp";

describe("path guards", () => {
  test("path traversal cannot escape the base origin", () => {
    const client = createClient({ baseUrl: "http://aem.local:4502" });
    const url = client.buildUrl("/{path}/{name}", { path: "../../../etc/passwd", name: "x" });
    expect(url.origin).toBe("http://aem.local:4502");
    expect(url.pathname).toBe("/..%2F..%2F..%2Fetc%2Fpasswd/x");
  });

  test("absolute and protocol-relative values stay same-origin", () => {
    const client = createClient({ baseUrl: "http://aem.local:4502" });
    const absolute = client.buildUrl("/{path}", { path: "http://evil.example" });
    expect(absolute.origin).toBe("http://aem.local:4502");
    expect(absolute.pathname).toBe("/http%3A%2F%2Fevil.example");
    const relative = client.buildUrl("/{path}", { path: "//evil.example/x" });
    expect(relative.origin).toBe("http://aem.local:4502");
    expect(relative.pathname).toBe("/%2F%2Fevil.example%2Fx");
  });

  test("missing path values are rejected", () => {
    const client = new AemClient();
    expect(() => client.buildUrl("/{path}/{name}", { path: "content" })).toThrow("Missing required path parameter");
    expect(() => client.buildUrl("/{path}", { path: "" })).toThrow("Missing required path parameter");
  });
});

describe("MCP body handling", () => {
  test("a tool with no file fields sends no request body", async () => {
    const seen: Array<RequestInit | undefined> = [];
    const client = new AemClient({
      baseUrl: "http://aem.local:4502",
      fetch: ((_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        seen.push(init);
        return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
      }) as typeof fetch,
    });
    const tool = createMcpTools(client).find((entry) => entry.operationId === "getAemProductInfo");
    const result = await tool?.handler({});
    expect(result?.isError).toBeUndefined();
    expect(seen).toHaveLength(1);
    expect(seen[0]?.body).toBeUndefined();
  });

  test("a tool with a file field sends multipart form data", async () => {
    const bodies: unknown[] = [];
    const client = new AemClient({
      baseUrl: "http://aem.local:4502",
      fetch: ((_input: string | URL | Request, init?: RequestInit): Promise<Response> => {
        bodies.push(init?.body);
        return Promise.resolve(new Response("ok", { status: 200 }));
      }) as typeof fetch,
    });
    const tool = createMcpTools(client).find((entry) => entry.operationId === "postPackageServiceJson");
    const result = await tool?.handler({ path: "etc/packages", cmd: "install", package: new Blob(["zip"]) });
    expect(result?.isError).toBeUndefined();
    expect(bodies[0]).toBeInstanceOf(FormData);
    expect((bodies[0] as FormData).has("package")).toBe(true);
  });
});
