const SPEC_RELATIVE_PATH = "../../../specs/valid/apisguru-apis-kubernetes.io-v1.10.0-swagger.json";

export interface SDKEndpoint {
  method: string;
  path: string;
  operationId: string;
}

interface OpenApiOperation {
  operationId?: string;
}

type OpenApiPathItem = Record<string, unknown>;

interface OpenApiDocument {
  paths?: Record<string, OpenApiPathItem>;
}

interface FileSystemModule {
  readFileSync: (target: string, encoding: string) => string;
}

const HTTP_METHODS = ["get", "post", "put", "patch", "delete", "head", "options"] as const;

const specUrl = new URL(SPEC_RELATIVE_PATH, import.meta.url);
const fsModuleName = "node:" + "fs";
const fileSystem = (await import(fsModuleName)) as unknown as FileSystemModule;
const specDocument = JSON.parse(fileSystem.readFileSync(decodeURIComponent(specUrl.pathname), "utf8")) as OpenApiDocument;

function endpointsFromDocument(doc: OpenApiDocument): SDKEndpoint[] {
  const collected: SDKEndpoint[] = [];
  for (const [path, item] of Object.entries(doc.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      const operation = item[method];
      if (!operation || typeof operation !== "object") continue;
      const operationId = (operation as OpenApiOperation).operationId;
      collected.push({
        method: method.toUpperCase(),
        path,
        operationId:
          typeof operationId === "string" && operationId.length > 0 ? operationId : `${method}_${path}`,
      });
    }
  }
  return collected;
}

export const SDK_ENDPOINTS: readonly SDKEndpoint[] = endpointsFromDocument(specDocument);
