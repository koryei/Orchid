/**
 * Usage example for the Geneea NLP SDK (not part of the published entry point).
 *
 * Run with `bun example.ts` after setting `GENEEA_USER_KEY`.
 */
import { GeneeaClient } from "./src/client";
import { createMcpServer } from "./src/mcp";

const client = new GeneeaClient({ apiKey: process.env["GENEEA_USER_KEY"] });

async function main(): Promise<void> {
  const status = await client.getStatus();
  console.log("service status:", status);

  const sentiment = await client.sentimentGet({ text: "This API is a joy to use.", language: "en" });
  console.log("sentiment:", sentiment.sentiment);

  const entities = await client.entitiesPost({ text: "Prague is the capital of Czechia." });
  console.log(
    "entities:",
    entities.entities.map((entity) => `${entity.entity} (${entity.type})`)
  );

  const server = createMcpServer(client);
  console.log(
    "mcp tools:",
    server.listTools().map((tool) => tool.name)
  );
  const topic = await server.callTool("detect_topic_get", {
    url: "https://en.wikipedia.org/wiki/Finance",
  });
  console.log("topic tool:", topic.content[0]?.text ?? "");
}

if (import.meta.main) {
  await main();
}
