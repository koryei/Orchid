import { describe, expect, test } from "bun:test";
import { AemClient, responseKindOf } from "../src/client";
import { createMcpTools } from "../src/mcp";

interface Captured {
  readonly method: string;
  readonly url: URL;
}

function capture(): { client: AemClient; calls: Captured[] } {
  const calls: Captured[] = [];
  const client = new AemClient({
    baseUrl: "http://aem.local:4502",
    fetch: ((input: string | URL | Request, init?: RequestInit): Promise<Response> => {
      calls.push({ method: init?.method ?? "GET", url: new URL(String(input)) });
      return Promise.resolve(new Response('{"ok":true}', { status: 200 }));
    }) as typeof fetch,
  });
  return { client, calls };
}

describe("MCP dispatch details", () => {
  test("numeric and string query parameters reach the URL", async () => {
    const { client, calls } = capture();
    const tool = createMcpTools(client).find((entry) => entry.operationId === "getQuery");
    const result = await tool?.handler({
      path: "/content",
      "p.limit": 10,
      "1_property": "jcr:title",
      "1_property.value": "orchid",
    });
    expect(result?.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("GET");
    expect(calls[0]?.url.searchParams.get("p.limit")).toBe("10");
    expect(calls[0]?.url.searchParams.get("1_property")).toBe("jcr:title");
    expect(calls[0]?.url.searchParams.get("1_property.value")).toBe("orchid");
  });

  test("array parameters are sent as repeated query values", async () => {
    const { client, calls } = capture();
    const tool = createMcpTools(client).find((entry) => entry.operationId === "postSamlConfiguration");
    const result = await tool?.handler({ path: ["/content/a", "/content/b"], apply: true });
    expect(result?.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.searchParams.getAll("path")).toEqual(["/content/a", "/content/b"]);
    expect(calls[0]?.url.searchParams.get("apply")).toBe("true");
  });

  test("path parameters are URL-encoded before dispatch", async () => {
    const { client, calls } = capture();
    const tool = createMcpTools(client).find((entry) => entry.operationId === "postPath");
    const result = await tool?.handler({ path: "content site", "jcr:primaryType": "sling:Folder", ":name": "new folder" });
    expect(result?.isError).toBeUndefined();
    expect(calls[0]?.method).toBe("POST");
    expect(calls[0]?.url.pathname).toBe("/content%20site/");
    expect(calls[0]?.url.searchParams.get(":name")).toBe("new folder");
  });

  test("boolean query parameters are sent as true/false", async () => {
    const { client, calls } = capture();
    const tool = createMcpTools(client).find((entry) => entry.operationId === "getAemHealthCheck");
    await tool?.handler({ combineTagsOr: false });
    expect(calls[0]?.url.searchParams.get("combineTagsOr")).toBe("false");
  });

  test("response kinds match the operation payload", () => {
    expect(responseKindOf("/etc/truststore/truststore.p12")).toBe("binary");
    expect(responseKindOf("/system/console/status-productinfo.json")).toBe("json");
    expect(responseKindOf("/system/health")).toBe("text");
  });
});
