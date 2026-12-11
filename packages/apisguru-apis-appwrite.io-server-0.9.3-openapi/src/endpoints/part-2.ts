import type { Row } from "./types";

/** Database operations. */
export const PART_2: readonly Row[] = [
  ["GET", "/database/collections", "databaseListCollections"],
  ["POST", "/database/collections", "databaseCreateCollection"],
  ["DELETE", "/database/collections/{collectionId}", "databaseDeleteCollection"],
  ["GET", "/database/collections/{collectionId}", "databaseGetCollection"],
  ["PUT", "/database/collections/{collectionId}", "databaseUpdateCollection"],
  ["GET", "/database/collections/{collectionId}/documents", "databaseListDocuments"],
  ["POST", "/database/collections/{collectionId}/documents", "databaseCreateDocument"],
  ["DELETE", "/database/collections/{collectionId}/documents/{documentId}", "databaseDeleteDocument"],
  ["GET", "/database/collections/{collectionId}/documents/{documentId}", "databaseGetDocument"],
  ["PATCH", "/database/collections/{collectionId}/documents/{documentId}", "databaseUpdateDocument"],
];
