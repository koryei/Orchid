import { describe, expect, test } from "bun:test";
import { OrchidClient } from "../src/client";
import { createMcpServer } from "../src/mcp";
import { delay, jsonResponse, usingServer } from "./chaos-helpers";

describe("chaos: OAuth refresh races", () => {
  test("concurrent requests share one single-flight refresh", async () => {
    let refreshes = 0;
    await usingServer(
      () => jsonResponse([]),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          tokenProvider: async () => {
            refreshes += 1;
            await delay(20);
            return "fresh-token";
          },
        });
        await Promise.all(Array.from({ length: 8 }, () => client.listManagementImageListsGetAll()));
        expect(refreshes).toBe(1);
        expect(server.count()).toBe(8);
        for (const request of server.requests) {
          expect(request.headers.get("Authorization")).toBe("Bearer fresh-token");
        }
      }
    );
  });

  test("a failed refresh is not cached and is retried by the next call", async () => {
    let refreshes = 0;
    await usingServer(
      () => jsonResponse([]),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          tokenProvider: async () => {
            refreshes += 1;
            if (refreshes === 1) {
              throw new Error("token endpoint unavailable");
            }
            return "recovered-token";
          },
        });
        await expect(client.listManagementImageListsGetAll()).rejects.toThrow("token endpoint unavailable");
        const lists = await client.listManagementImageListsGetAll();
        expect(lists).toEqual([]);
        expect(refreshes).toBe(2);
        expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer recovered-token");
      }
    );
  });

  test("a rotating token is used by the next request after the refresh settles", async () => {
    let refreshes = 0;
    await usingServer(
      () => jsonResponse([]),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          tokenProvider: async () => {
            refreshes += 1;
            return `token-${refreshes}`;
          },
        });
        await client.listManagementImageListsGetAll();
        await client.listManagementImageListsGetAll();
        expect(refreshes).toBe(2);
        expect(server.requests[0]?.headers.get("Authorization")).toBe("Bearer token-1");
        expect(server.requests[1]?.headers.get("Authorization")).toBe("Bearer token-2");
      }
    );
  });

  test("MCP tool calls racing on the same client share one refresh", async () => {
    let refreshes = 0;
    await usingServer(
      () => jsonResponse({ DetectedLanguage: "eng" }),
      async (server) => {
        const client = new OrchidClient({
          baseUrl: server.baseUrl,
          tokenProvider: async () => {
            refreshes += 1;
            await delay(15);
            return "mcp-token";
          },
        });
        const mcp = createMcpServer(client);
        const results = await Promise.all([
          mcp.callTool("text_moderation_detect_language", { text: "hello" }),
          mcp.callTool("text_moderation_detect_language", { text: "bonjour" }),
          mcp.callTool("text_moderation_detect_language", { text: "hola" }),
        ]);
        expect(results.every((result) => result.isError === undefined)).toBe(true);
        expect(refreshes).toBe(1);
        expect(server.count()).toBe(3);
        for (const request of server.requests) {
          expect(request.headers.get("Authorization")).toBe("Bearer mcp-token");
        }
      }
    );
  });

  test("no token provider means no Authorization header", async () => {
    await usingServer(
      () => jsonResponse([]),
      async (server) => {
        const client = new OrchidClient({ baseUrl: server.baseUrl });
        await client.listManagementImageListsGetAll();
        expect(server.requests[0]?.headers.get("Authorization")).toBeNull();
      }
    );
  });
});
