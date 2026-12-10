/**
 * Compact endpoint manifest for the Certificate Authority Service API (v1),
 * derived from `specs/valid/apisguru-apis-googleapis.com-privateca-v1-openapi.json`.
 *
 * Paths are stored as a segment trie and operations as a flat table so the full
 * 100% endpoint manifest stays tiny inside the gzipped bundle budget.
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
  "v1",
  "{caPool}:fetchCaCerts",
  "{name}",
  "locations",
  "operations",
  "{name}:activate",
  "{name}:cancel",
  "{name}:disable",
  "{name}:enable",
  "{name}:fetch",
  "{name}:revoke",
  "{name}:undelete",
  "{parent}/caPools",
  "{parent}/certificateAuthorities",
  "{parent}/certificateRevocationLists",
  "{parent}/certificateTemplates",
  "{parent}/certificates",
  "{resource}:getIamPolicy",
  "{resource}:setIamPolicy",
  "{resource}:testIamPermissions",
];

/** Trie nodes as `<parent>,<segment>` pairs; node 0 is the root. */
const NODES = [
  "0,0",
  "1,1",
  "1,2",
  "3,3",
  "3,4",
  "1,5",
  "1,6",
  "1,7",
  "1,8",
  "1,9",
  "1,10",
  "1,11",
  "1,12",
  "1,13",
  "1,14",
  "1,15",
  "1,16",
  "1,17",
  "1,18",
  "1,19",
].join(";");

/** Operations as `<node> <methodIndex> <operationId>` lines. */
const OPS = [
  "2 1 privateca.projects.locations.caPools.fetchCaCerts",
  "3 4 privateca.projects.locations.operations.delete",
  "3 0 privateca.projects.locations.operations.get",
  "3 3 privateca.projects.locations.certificateTemplates.patch",
  "4 0 privateca.projects.locations.list",
  "5 0 privateca.projects.locations.operations.list",
  "6 1 privateca.projects.locations.caPools.certificateAuthorities.activate",
  "7 1 privateca.projects.locations.operations.cancel",
  "8 1 privateca.projects.locations.caPools.certificateAuthorities.disable",
  "9 1 privateca.projects.locations.caPools.certificateAuthorities.enable",
  "10 0 privateca.projects.locations.caPools.certificateAuthorities.fetch",
  "11 1 privateca.projects.locations.caPools.certificates.revoke",
  "12 1 privateca.projects.locations.caPools.certificateAuthorities.undelete",
  "13 0 privateca.projects.locations.caPools.list",
  "13 1 privateca.projects.locations.caPools.create",
  "14 0 privateca.projects.locations.caPools.certificateAuthorities.list",
  "14 1 privateca.projects.locations.caPools.certificateAuthorities.create",
  "15 0 privateca.projects.locations.caPools.certificateAuthorities.certificateRevocationLists.list",
  "16 0 privateca.projects.locations.certificateTemplates.list",
  "16 1 privateca.projects.locations.certificateTemplates.create",
  "17 0 privateca.projects.locations.caPools.certificates.list",
  "17 1 privateca.projects.locations.caPools.certificates.create",
  "18 0 privateca.projects.locations.certificateTemplates.getIamPolicy",
  "19 1 privateca.projects.locations.certificateTemplates.setIamPolicy",
  "20 1 privateca.projects.locations.certificateTemplates.testIamPermissions",
].join("\n");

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
