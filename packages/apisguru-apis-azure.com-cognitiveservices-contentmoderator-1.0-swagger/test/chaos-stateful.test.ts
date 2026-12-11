import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { emptyResponse, jsonResponse, readJsonBody, usingServer } from "./chaos-helpers";

describe("chaos: stateful mock round trips", () => {
  test("image lists are created, listed, updated and deleted against shared state", async () => {
    const store = new Map<number, { Id: number; Name: string }>();
    let nextId = 1;
    await usingServer(
      async (request) => {
        const url = new URL(request.url);
        const match = /\/imagelists\/(\d+)/.exec(url.pathname);
        if (request.method === "POST" && url.pathname.endsWith("/imagelists")) {
          const body = await readJsonBody(request);
          const created = { Id: nextId, Name: String(body.Name ?? "") };
          store.set(created.Id, created);
          nextId += 1;
          return jsonResponse(created, 201);
        }
        if (request.method === "GET" && match) {
          const found = store.get(Number(match[1]));
          return found ? jsonResponse(found) : jsonResponse({ Error: { Code: "404" } }, 404);
        }
        if (request.method === "PUT" && match) {
          const body = await readJsonBody(request);
          const updated = { Id: Number(match[1]), Name: String(body.Name ?? "") };
          store.set(updated.Id, updated);
          return jsonResponse(updated);
        }
        if (request.method === "DELETE" && match) {
          store.delete(Number(match[1]));
          return emptyResponse(204);
        }
        return jsonResponse(Array.from(store.values()));
      },
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        const created = await client.listManagementImageListsCreate({ Name: "first" });
        expect(created.Id).toBe(1);
        const details = await client.listManagementImageListsGetDetails({ listId: "1" });
        expect(details.Name).toBe("first");
        const updated = await client.listManagementImageListsUpdate({ listId: "1" }, { Name: "renamed" });
        expect(updated.Name).toBe("renamed");
        const all = await client.listManagementImageListsGetAll();
        expect(all).toHaveLength(1);
        const deleted = await client.listManagementImageListsDelete({ listId: "1" });
        expect(deleted).toBeUndefined();
        const missing = await client
          .listManagementImageListsGetDetails({ listId: "1" })
          .catch((caught: unknown) => caught);
        expect(missing).toBeInstanceOf(Error);
        expect(store.size).toBe(0);
        expect(server.count()).toBe(6);
      }
    );
  });

  test("term list state tracks added and removed terms", async () => {
    const terms = new Set<string>();
    await usingServer(
      async (request) => {
        const url = new URL(request.url);
        const term = /\/terms\/([^/]+)$/.exec(url.pathname)?.[1];
        if (request.method === "POST" && term) {
          terms.add(decodeURIComponent(term));
          return emptyResponse(204);
        }
        if (request.method === "DELETE" && term) {
          terms.delete(decodeURIComponent(term));
          return emptyResponse(204);
        }
        if (request.method === "GET") {
          return jsonResponse({ Terms: Array.from(terms), language: url.searchParams.get("language") });
        }
        terms.clear();
        return emptyResponse(204);
      },
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        await client.listManagementTermAddTerm({ listId: "1", term: "alpha", language: "eng" });
        await client.listManagementTermAddTerm({ listId: "1", term: "beta", language: "eng" });
        const listed = (await client.listManagementTermGetAllTerms({ listId: "1", language: "eng" })) as {
          Terms: string[];
          language: string;
        };
        expect(listed.Terms).toEqual(["alpha", "beta"]);
        expect(listed.language).toBe("eng");
        await client.listManagementTermDeleteTerm({ listId: "1", term: "alpha", language: "eng" });
        expect(terms.size).toBe(1);
        await client.listManagementTermDeleteAllTerms({ listId: "1", language: "eng" });
        expect(terms.size).toBe(0);
        expect(server.count()).toBe(5);
      }
    );
  });

  test("binary uploads reach the server as raw bytes", async () => {
    await usingServer(
      async (request) => {
        const bytes = new Uint8Array(await request.arrayBuffer());
        return jsonResponse({ ContentId: Array.from(bytes).join(","), Status: { Code: 3000 } });
      },
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        const image = new Blob([new Uint8Array([7, 8, 9])], { type: "image/png" });
        const result = (await client.imageModerationEvaluateFileInput(image, { language: "eng" })) as unknown as {
          ContentId?: string;
        };
        expect(result.ContentId).toBe("7,8,9");
        const url = new URL(server.requests[0]?.url ?? "");
        expect(url.searchParams.get("overload")).toBe("stream");
        expect(server.requests[0]?.headers.get("Content-Type")).toBe("image/png");
      }
    );
  });

  test("text bodies keep their content type end to end", async () => {
    await usingServer(
      async (request) => jsonResponse({ Body: await request.text(), Type: request.headers.get("Content-Type") }),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        const result = (await client.textModerationDetectLanguage("hello world")) as unknown as {
          Body: string;
          Type: string;
        };
        expect(result.Body).toBe("hello world");
        expect(result.Type?.startsWith("text/plain")).toBe(true);
        expect(server.count()).toBe(1);
      }
    );
  });

  test("MCP tools dispatch through the real HTTP client", async () => {
    await usingServer(
      async (request) => {
        const url = new URL(request.url);
        if (url.pathname.endsWith("/ProcessText/Screen/")) {
          return jsonResponse({ OriginalText: await request.text(), Language: url.searchParams.get("language") });
        }
        return jsonResponse({ ReviewId: "rv-1" });
      },
      async (server) => {
        const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl }));
        const screened = await mcp.callTool("text_moderation_screen_text", { text: "screen me", language: "eng" });
        expect(screened.isError).toBeUndefined();
        expect(screened.content[0]?.text).toContain("screen me");
        const review = await mcp.callTool("reviews_get_review", { teamName: "team", reviewId: "rv-1" });
        expect(review.content[0]?.text).toBe(JSON.stringify({ ReviewId: "rv-1" }));
        expect(server.count()).toBe(2);
      }
    );
  });

  test("MCP reports retry exhaustion as an error result with the status", async () => {
    await usingServer(
      () => jsonResponse({ Error: { Code: "503" } }, 503),
      async (server) => {
        const mcp = createMcpServer(new OrchidClient({ baseUrl: server.baseUrl, baseDelayMs: 1, maxRetries: 1 }));
        const result = await mcp.callTool("list_management_image_lists_get_all", {});
        expect(result.isError).toBe(true);
        expect(result.content[0]?.text.startsWith("503:")).toBe(true);
        expect(server.count()).toBe(2);
      }
    );
  });
});
