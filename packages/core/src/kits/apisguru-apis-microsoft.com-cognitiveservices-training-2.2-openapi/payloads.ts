/** Operation ids whose payload is a multipart image upload. */
export const FORM_OPERATIONS: ReadonlySet<string> = new Set([
  "CreateImagesFromData",
  "QuickTestImage",
]);

/** Operation ids whose single JSON body travels under a named input key. */
export const BODY_KEYS: Readonly<Record<string, string>> = {
  UpdateProject: "project",
  CreateImagesFromFiles: "batch",
  CreateImagesFromPredictions: "batch",
  CreateImageRegions: "batch",
  CreateImageTags: "batch",
  CreateImagesFromUrls: "batch",
  UpdateIteration: "iteration",
  QueryPredictions: "token",
  QuickTestImageUrl: "imageUrl",
  UpdateTag: "tag",
};

/** Decodes base64 image bytes into a byte array. */
export function decodeBase64(value: string): Uint8Array {
  const binary = atob(value);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}
