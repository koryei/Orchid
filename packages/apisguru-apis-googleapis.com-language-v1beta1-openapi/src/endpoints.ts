/**
 * Compact endpoint manifest for the Cloud Natural Language API (v1beta1),
 * generated from
 * `specs/valid/apisguru-apis-googleapis.com-language-v1beta1-openapi.json`.
 *
 * Paths are stored as a segment trie and operations as a flat table so the full
 * 100% endpoint manifest stays inside the gzipped bundle budget.
 */

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

/** HTTP methods referenced by the operation table. */
const METHODS: readonly string[] = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

/** Unique path segments referenced by the trie. */
const SEGMENTS: readonly string[] = [
  "v1beta1",
  "documents:analyzeEntities",
  "documents:analyzeSentiment",
  "documents:analyzeSyntax",
  "documents:annotateText",
];

/** Trie nodes as `<parent>,<segment>` pairs; node 0 is the root. */
const NODES = "0,0;1,1;1,2;1,3;1,4";

/** Operations as `<node> <methodIndex> <operationId>` lines. */
const OPS =
  "2 1 language.documents.analyzeEntities\n" +
  "3 1 language.documents.analyzeSentiment\n" +
  "4 1 language.documents.analyzeSyntax\n" +
  "5 1 language.documents.annotateText";

function buildEndpoints(): readonly EndpointSpec[] {
  const nodes: readonly (readonly [number, number])[] = NODES.split(";").map((raw) => {
    const comma = raw.indexOf(",");
    return [Number(raw.slice(0, comma)), Number(raw.slice(comma + 1))] as const;
  });
  const resolved: string[] = [""];
  const resolve = (id: number): string => {
    const cached = resolved[id];
    if (cached !== undefined) {
      return cached;
    }
    const node = nodes[id - 1];
    if (node === undefined) {
      throw new Error(`Unknown path node: ${id}`);
    }
    const value = `${resolve(node[0])}/${SEGMENTS[node[1]] ?? ""}`;
    resolved[id] = value;
    return value;
  };
  return OPS.split("\n").map((line) => {
    const first = line.indexOf(" ");
    const second = line.indexOf(" ", first + 1);
    return {
      method: METHODS[Number(line.slice(first + 1, second))] ?? "GET",
      path: resolve(Number(line.slice(0, first))),
      operationId: line.slice(second + 1),
    };
  });
}

/** 100% of the operations defined in the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = buildEndpoints();
