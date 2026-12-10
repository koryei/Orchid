import { z } from "zod";
import { VisageCloudClient, type ClientOptions } from "./client.js";

export interface McpTool<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly handler: (input: unknown) => Promise<unknown>;
}

interface ToolSpec<TInput> {
  readonly name: string;
  readonly description: string;
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
  readonly inputSchema: z.ZodType<TInput>;
  readonly run: (input: TInput, client: VisageCloudClient) => Promise<unknown>;
}

function defineTool<TInput>(spec: ToolSpec<TInput>, client: VisageCloudClient): McpTool<TInput> {
  return {
    name: spec.name,
    description: spec.description,
    method: spec.method,
    path: spec.path,
    operationId: spec.operationId,
    inputSchema: spec.inputSchema,
    handler: async (input: unknown): Promise<unknown> => spec.run(spec.inputSchema.parse(input), client),
  };
}

const accessKey = z.string().min(1).describe("The accessKey provided by VisageCloud");
const secretKey = z.string().min(1).describe("The secretKey or readOnlyKey provided by VisageCloud");
const authFields = { accessKey, secretKey };
const collectionId = z
  .string()
  .min(1)
  .describe("Uniquely identified collection that can store multiple profiles");
const profileId = z.string().min(1).describe("The profile that contains the faces");
const idField = z.string().min(1).describe("The unique identifier of the resource");
const streamIdField = z.string().min(1).describe("The id of the stream");
const purposes = z
  .array(z.enum(["FEATURES", "LANDMARKS", "ATTRIBUTES"]))
  .min(1)
  .describe("The declared purposes of the collection");
const attributeFilters = z
  .array(z.enum(["NO_FILTER", "GENDER_FILTER", "AGE_GROUP_FILTER"]))
  .min(1)
  .describe("Filters applied on the recognition operation");
const labels = z.array(z.string().min(1)).min(1).describe("Labels associated with the given picture");
const filterStrings = z
  .array(z.string().min(1))
  .min(1)
  .describe("Feature filters used for robustness of feature extraction");
const picture = z
  .union([z.string().min(1), z.instanceof(Blob)])
  .describe("The picture itself as multipart form data: a Blob upload or a data string");

const analysisFields = {
  storeAnalysisPicture: z.boolean().optional().describe("Store the picture of the analysis for later retrieval"),
  storeFacePictures: z.boolean().optional().describe("Store the faces inside the picture for later retrieval"),
  storeResult: z.boolean().optional().describe("Store the result of the analysis"),
  retentionTime: z.number().int().optional().describe("How many seconds the results should be retained"),
  algorithmVersion: z.enum(["V1", "V2"]).optional().describe("Algorithm version"),
  autoRotate: z.boolean().optional().describe("Auto-rotate to find flipped or rotated faces"),
  skipEXIF: z.boolean().optional().describe("Skip EXIF rotation processing"),
  waitForPictureUpload: z.boolean().optional().describe("Wait until the picture is uploaded before responding"),
  filters: filterStrings.optional(),
  options: z.string().min(1).optional().describe("Options for preprocessing of the image"),
};

const streamFields = {
  method: z
    .enum(["WEBRTC_PULL", "WEBRTC_PUSH", "INGESTION_ENDPOINT"])
    .optional()
    .describe("Streaming method"),
  username: z.string().min(1).optional().describe("Username for the stream source"),
  password: z.string().min(1).optional().describe("Password for the stream source"),
  skipFramesWithNoFaces: z.boolean().optional().describe("Skip frames without any detected face"),
  retentionTime: z.number().int().optional().describe("Number of seconds for frames to be kept"),
  storeOriginalFrames: z.boolean().optional().describe("Store the original frames for later retrieval"),
  storeAttendanceFaces: z.boolean().optional().describe("Store face clippings of recognized faces"),
  storeAttendanceFrames: z.boolean().optional().describe("Store frames with a recognized face in them"),
  isActive: z.boolean().optional().describe("Whether the stream is currently active"),
  associatedCollections: z
    .array(z.string().min(1))
    .optional()
    .describe("Collection ids used to measure attendance"),
  attributes: z.string().min(1).optional().describe("Attributes of the stream"),
};

function accountAndAnalysisTools(client: VisageCloudClient): readonly McpTool<unknown>[] {
  return [
    defineTool(
      {
        name: "get_account_by_access_key",
        description: "Get account information by accessKey and secretKey.",
        method: "GET",
        path: "/rest/v1.1/account/account",
        operationId: "getAccountByAccessKeyUsingGET",
        inputSchema: z.object({ ...authFields }).strict(),
        run: (input, sdk) => sdk.getAccountByAccessKey(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_billing_per_account",
        description: "Get billing information by accessKey and secretKey.",
        method: "GET",
        path: "/rest/v1.1/account/billing",
        operationId: "getBillingPerAccountUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            startDateTime: z.string().min(1).optional().describe("Billing window start (date-time)"),
            endDateTime: z.string().min(1).optional().describe("Billing window end (date-time)"),
            dateTemplate: z.string().min(1).optional().describe("Date template used to aggregate billing"),
          })
          .strict(),
        run: (input, sdk) => sdk.getBillingPerAccount(input),
      },
      client
    ),
    defineTool(
      {
        name: "change_password",
        description: "Change password for an account using the old password.",
        method: "POST",
        path: "/rest/v1.1/account/changePassword",
        operationId: "changePasswordUsingPOST",
        inputSchema: z
          .object({
            email: z.string().min(1).describe("Account email"),
            oldPassword: z.string().min(1).describe("Current password"),
            newPassword: z.string().min(1).describe("Replacement password"),
          })
          .strict(),
        run: (input, sdk) => sdk.changePassword(input),
      },
      client
    ),
    defineTool(
      {
        name: "login_with_email",
        description: "Get account information including accessKey and secretKey by email and password.",
        method: "POST",
        path: "/rest/v1.1/account/login",
        operationId: "loginWithEmailUsingPOST",
        inputSchema: z
          .object({
            email: z.string().min(1).describe("Account email"),
            password: z.string().min(1).describe("Account password"),
          })
          .strict(),
        run: (input, sdk) => sdk.loginWithEmail(input),
      },
      client
    ),
    defineTool(
      {
        name: "compare_faces",
        description: "Compare several faces identified by faceHash, without depending on mapping faces to profiles.",
        method: "GET",
        path: "/rest/v1.1/analysis/compare",
        operationId: "compareFacesUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            faceHashes: z
              .union([z.string().min(1), z.array(z.string().min(1)).min(1)])
              .describe("The IDs of the faces which you want compared, comma-separated"),
            showDetails: z.boolean().optional().describe("Show details of the comparison"),
          })
          .strict(),
        run: (input, sdk) => sdk.compareFaces(input),
      },
      client
    ),
    defineTool(
      {
        name: "perform_analysis",
        description: "Perform detection on a given picture or picture URL.",
        method: "POST",
        path: "/rest/v1.1/analysis/detection",
        operationId: "performAnalysisUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            ...analysisFields,
            pictureURL: z.string().min(1).optional().describe("The URL of the picture"),
            picture: picture.optional(),
          })
          .strict(),
        run: (input, sdk) => sdk.performAnalysis(input),
      },
      client
    ),
    defineTool(
      {
        name: "retrive_latest",
        description: "Retrieve the last count operations per current account.",
        method: "GET",
        path: "/rest/v1.1/analysis/listLatest",
        operationId: "retriveLatestUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            count: z.number().int().optional().describe("How many records to retrieve at a time"),
          })
          .strict(),
        run: (input, sdk) => sdk.retriveLatest(input),
      },
      client
    ),
    defineTool(
      {
        name: "perform_recognition",
        description: "Perform labeled recognition on a given picture or picture URL.",
        method: "POST",
        path: "/rest/v1.1/analysis/recognition",
        operationId: "performRecognitionUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            ...analysisFields,
            collectionId,
            labels: labels.optional(),
            attributeFilters: attributeFilters.optional(),
            pictureURL: z.string().min(1).optional().describe("The URL of the picture"),
            picture: picture.optional(),
          })
          .strict(),
        run: (input, sdk) => sdk.performRecognition(input),
      },
      client
    ),
    defineTool(
      {
        name: "retrieve_analysis",
        description: "Retrieve a complete analysis object including both detection and recognition information.",
        method: "GET",
        path: "/rest/v1.1/analysis/retrieve",
        operationId: "retrieveAnalysisUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            analysisId: z.string().min(1).describe("The ID of the analysis to retrieve"),
          })
          .strict(),
        run: (input, sdk) => sdk.retrieveAnalysis(input),
      },
      client
    ),
    defineTool(
      {
        name: "counter",
        description: "Count individuals in streams or collections.",
        method: "POST",
        path: "/rest/v1.1/analytics/counting",
        operationId: "counterUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            collectionIds: z.array(z.string().min(1)).optional().describe("Collection ids"),
            streamIds: z.array(z.string().min(1)).optional().describe("Stream ids"),
            startDateTime: z.string().min(1).optional().describe("Counting window start (date-time)"),
            endDateTime: z.string().min(1).optional().describe("Counting window end (date-time)"),
            visitDuration: z.number().int().optional().describe("Visit duration in milliseconds"),
            maxIterations: z.number().int().optional().describe("Maximum iterations"),
            maxBatchIterations: z.number().int().optional().describe("Maximum batch iterations"),
            minNeighborsMergedPerIteration: z
              .number()
              .int()
              .optional()
              .describe("Minimum neighbors merged per iteration"),
            mergingStep: z.number().optional().describe("Merging step"),
            shuffling: z.boolean().optional().describe("Shuffle the input before counting"),
          })
          .strict(),
        run: (input, sdk) => sdk.counter(input),
      },
      client
    ),
    defineTool(
      {
        name: "presence_timeseries",
        description:
          "Show audience (based on number of occurrences of each person) breakdown per declared attribute (age, gender).",
        method: "POST",
        path: "/rest/v1.1/analytics/presence/timeseries",
        operationId: "presenceTimeseriesUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            streamIds: z.array(z.string().min(1)).optional().describe("Stream ids"),
            startDateTime: z.string().min(1).optional().describe("Timeseries window start (date-time)"),
            endDateTime: z.string().min(1).optional().describe("Timeseries window end (date-time)"),
            step: z.number().int().optional().describe("Step of the timeseries in seconds"),
            attributes: z.array(z.string().min(1)).min(1).describe("Attributes to break the audience down by"),
          })
          .strict(),
        run: (input, sdk) => sdk.presenceTimeseries(input),
      },
      client
    ),
    defineTool(
      {
        name: "presence_total",
        description:
          "Show presence (based on number of occurrences of each face) breakdown per declared attribute (age, gender).",
        method: "POST",
        path: "/rest/v1.1/analytics/presence/total",
        operationId: "presenceTotalUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            streamIds: z.array(z.string().min(1)).min(1).describe("Stream ids"),
            startDateTime: z.string().min(1).optional().describe("Presence window start (date-time)"),
            endDateTime: z.string().min(1).optional().describe("Presence window end (date-time)"),
            attributes: z.array(z.string().min(1)).min(1).describe("Attributes to break the presence down by"),
          })
          .strict(),
        run: (input, sdk) => sdk.presenceTotal(input),
      },
      client
    ),
    defineTool(
      {
        name: "remove_classifer",
        description: "Delete existing classifier.",
        method: "DELETE",
        path: "/rest/v1.1/classifier/svm",
        operationId: "removeClassiferUsingDELETE",
        inputSchema: z
          .object({
            ...authFields,
            id: z.string().min(1).describe("The id of the classifier that will be removed"),
          })
          .strict(),
        run: (input, sdk) => sdk.removeClassifer(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_classifer_full",
        description: "Get classifier full.",
        method: "GET",
        path: "/rest/v1.1/classifier/svm",
        operationId: "getClassiferFullUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            id: z.string().min(1).describe("The id of the classifier"),
          })
          .strict(),
        run: (input, sdk) => sdk.getClassiferFull(input),
      },
      client
    ),
    defineTool(
      {
        name: "add_svm_classifier",
        description: "Create new SVM classifier with given name.",
        method: "POST",
        path: "/rest/v1.1/classifier/svm",
        operationId: "addSVMClassifierUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            name: z.string().min(1).describe("The name of the SVM classifier that will be created"),
            collectionIds: z.array(z.string().min(1)).min(1).describe("Collection ids"),
            preprocessor: z.string().min(1).optional().describe("Preprocessor"),
            classificationAttributeName: z.string().min(1).describe("Classification attribute name"),
            considerViewPoints: z.boolean().optional().describe("Consider view points"),
            seed: z.number().int().optional().describe("Seed for dividing training and evaluation sets"),
            trainingRatio: z.number().optional().describe("Training ratio"),
            probabilityParameter: z.number().int().optional().describe("Probability parameter"),
            gammaParameter: z.number().optional().describe("Gamma parameter"),
            nuParameter: z.number().optional().describe("Nu parameter"),
            cParameter: z.number().optional().describe("C parameter"),
            svmTypeParameter: z.number().int().optional().describe("SVM type parameter"),
            kernelTypeParameter: z.number().int().optional().describe("Kernel type parameter"),
            cacheSizeParameter: z.number().optional().describe("Cache size parameter"),
            epsParameter: z.number().optional().describe("Epsilon parameter"),
          })
          .strict(),
        run: (input, sdk) => sdk.addSVMClassifier(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_classifer_status",
        description: "Get classifier status.",
        method: "GET",
        path: "/rest/v1.1/classifier/svm/status",
        operationId: "getClassiferStatusUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            id: z.string().min(1).describe("The id of the classifier"),
          })
          .strict(),
        run: (input, sdk) => sdk.getClassiferStatus(input),
      },
      client
    ),
  ];
}

function collectionTools(client: VisageCloudClient): readonly McpTool<unknown>[] {
  return [
    defineTool(
      {
        name: "get_all_collections",
        description: "Retrieve all collections.",
        method: "GET",
        path: "/rest/v1.1/collection/",
        operationId: "getAllCollectionsUsingGET",
        inputSchema: z.object({ ...authFields }).strict(),
        run: (input, sdk) => sdk.getAllCollections(input),
      },
      client
    ),
    defineTool(
      {
        name: "add_collection",
        description: "Create new empty collection with given name.",
        method: "POST",
        path: "/rest/v1.1/collection/",
        operationId: "addCollectionUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            name: z.string().min(1).describe("The name of the collection that will be created"),
            preload: z.boolean().optional().describe("Whether to preload the collection"),
            evictable: z.boolean().optional().describe("Whether the collection can be evicted"),
            purposes: purposes.optional(),
          })
          .strict(),
        run: (input, sdk) => sdk.addCollection(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_all_collections2",
        description: "Retrieve all collections through the deprecated collection/all alias.",
        method: "GET",
        path: "/rest/v1.1/collection/all",
        operationId: "getAllCollections2UsingGET",
        inputSchema: z.object({ ...authFields }).strict(),
        run: (input, sdk) => sdk.getAllCollections2(input),
      },
      client
    ),
    defineTool(
      {
        name: "delete_collection2",
        description: "Delete an existing collection through the deprecated collection/collection alias.",
        method: "DELETE",
        path: "/rest/v1.1/collection/collection",
        operationId: "deleteCollection2UsingDELETE",
        inputSchema: z.object({ ...authFields, collectionId }).strict(),
        run: (input, sdk) => sdk.deleteCollection2(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_collection2",
        description: "Retrieve existing collection content through the deprecated collection/collection alias.",
        method: "GET",
        path: "/rest/v1.1/collection/collection",
        operationId: "getCollection2UsingGET",
        inputSchema: z.object({ ...authFields, collectionId }).strict(),
        run: (input, sdk) => sdk.getCollection2(input),
      },
      client
    ),
    defineTool(
      {
        name: "add_collection2",
        description: "Create a new empty collection through the deprecated collection/collection alias.",
        method: "POST",
        path: "/rest/v1.1/collection/collection",
        operationId: "addCollection2UsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            collectionName: z.string().min(1).describe("The name of the collection that will be created"),
            preload: z.boolean().optional().describe("Whether to preload the collection"),
            evictable: z.boolean().optional().describe("Whether the collection can be evicted"),
            purposes: purposes.optional(),
          })
          .strict(),
        run: (input, sdk) => sdk.addCollection2(input),
      },
      client
    ),
    defineTool(
      {
        name: "export_csv",
        description: "Retrieve collection content for data analysis as CSV.",
        method: "GET",
        path: "/rest/v1.1/collection/export/csv",
        operationId: "exportCSVUsingGET",
        inputSchema: z.object({ ...authFields, collectionId }).strict(),
        run: (input, sdk) => sdk.exportCSV(input),
      },
      client
    ),
    defineTool(
      {
        name: "repurpose_collection",
        description: "Change purpose of existing collection.",
        method: "PUT",
        path: "/rest/v1.1/collection/purpose",
        operationId: "repurposeCollectionUsingPUT",
        inputSchema: z.object({ ...authFields, collectionId, purposes }).strict(),
        run: (input, sdk) => sdk.repurposeCollection(input),
      },
      client
    ),
    defineTool(
      {
        name: "delete_collection",
        description: "Delete existing collection with associated profiles and faces.",
        method: "DELETE",
        path: "/rest/v1.1/collection/{id}",
        operationId: "deleteCollectionUsingDELETE",
        inputSchema: z.object({ ...authFields, id: idField }).strict(),
        run: (input, sdk) => sdk.deleteCollection(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_collection",
        description: "Retrieve existing collection content.",
        method: "GET",
        path: "/rest/v1.1/collection/{id}",
        operationId: "getCollectionUsingGET",
        inputSchema: z.object({ ...authFields, id: idField }).strict(),
        run: (input, sdk) => sdk.getCollection(input),
      },
      client
    ),
    defineTool(
      {
        name: "update_collection",
        description: "Update an existing collection with a given id.",
        method: "PATCH",
        path: "/rest/v1.1/collection/{id}",
        operationId: "updateCollectionUsingPATCH",
        inputSchema: z
          .object({
            ...authFields,
            id: idField,
            name: z.string().min(1).optional().describe("The name of the collection that will be updated"),
            purposes: purposes.optional(),
          })
          .strict(),
        run: (input, sdk) => sdk.updateCollection(input),
      },
      client
    ),
    defineTool(
      {
        name: "update_collection2",
        description: "Update an existing collection with a given id through the deprecated POST alias.",
        method: "POST",
        path: "/rest/v1.1/collection/{id}",
        operationId: "updateCollection2UsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            id: idField,
            name: z.string().min(1).optional().describe("The name of the collection that will be updated"),
            purposes: purposes.optional(),
          })
          .strict(),
        run: (input, sdk) => sdk.updateCollection2(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_all_collection_profiles",
        description: "Gets all the profiles associated to a collection.",
        method: "GET",
        path: "/rest/v1.1/collection/{id}/profile",
        operationId: "getAllCollectionProfilesUsingGET",
        inputSchema: z.object({ ...authFields, id: idField }).strict(),
        run: (input, sdk) => sdk.getAllCollectionProfiles(input),
      },
      client
    ),
  ];
}

function profileTools(client: VisageCloudClient): readonly McpTool<unknown>[] {
  return [
    defineTool(
      {
        name: "remove_classification_attributes_from_profile",
        description: "Removes classification attributes from a profile.",
        method: "DELETE",
        path: "/rest/v1.1/profile/classificationAttributes",
        operationId: "removeClassificationAttributesFromProfileUsingDELETE",
        inputSchema: z.object({ ...authFields, profileId, collectionId }).strict(),
        run: (input, sdk) => sdk.removeClassificationAttributesFromProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_classification_attributes_from_profile",
        description: "Gets classification attributes from a profile.",
        method: "GET",
        path: "/rest/v1.1/profile/classificationAttributes",
        operationId: "getClassificationAttributesFromProfileUsingGET",
        inputSchema: z.object({ ...authFields, profileId, collectionId }).strict(),
        run: (input, sdk) => sdk.getClassificationAttributesFromProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "map_classification_attributes_to_profile",
        description: "Maps classification attributes to a profile.",
        method: "PUT",
        path: "/rest/v1.1/profile/classificationAttributes",
        operationId: "mapClassificationAttributesToProfileUsingPUT",
        inputSchema: z
          .object({
            ...authFields,
            profileId,
            collectionId,
            classificationAttributes: z
              .string()
              .min(1)
              .describe("Comma separated key:value classification attributes"),
          })
          .strict(),
        run: (input, sdk) => sdk.mapClassificationAttributesToProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_profile_enrollment_status",
        description:
          "Gets the enrollment status of a profile: information on whether it is suitable for authentication.",
        method: "GET",
        path: "/rest/v1.1/profile/enrollmentStatus",
        operationId: "getProfileEnrollmentStatusUsingGET",
        inputSchema: z.object({ ...authFields, profileId, collectionId }).strict(),
        run: (input, sdk) => sdk.getProfileEnrollmentStatus(input),
      },
      client
    ),
    defineTool(
      {
        name: "remove_faces_from_profile",
        description: "Removes (unmaps) a list of faces, identified by faceHashes, from a profile.",
        method: "DELETE",
        path: "/rest/v1.1/profile/map",
        operationId: "removeFacesFromProfileUsingDELETE",
        inputSchema: z
          .object({
            ...authFields,
            faceHashes: z.string().min(1).describe("Comma separated face hashes removed from the profile"),
            profileId,
            collectionId,
          })
          .strict(),
        run: (input, sdk) => sdk.removeFacesFromProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_faces_from_profile",
        description: "Gets all the faceHashes associated to a profile.",
        method: "GET",
        path: "/rest/v1.1/profile/map",
        operationId: "getFacesFromProfileUsingGET",
        inputSchema: z.object({ ...authFields, profileId, collectionId }).strict(),
        run: (input, sdk) => sdk.getFacesFromProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "map_faces_to_profile",
        description: "Adds (maps) a list of faces, identified by faceHashes, to a profile.",
        method: "POST",
        path: "/rest/v1.1/profile/map",
        operationId: "mapFacesToProfileUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            faceHashes: z.string().min(1).describe("Comma separated face hashes associated to the profile"),
            profileId,
            collectionId,
          })
          .strict(),
        run: (input, sdk) => sdk.mapFacesToProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "delete_profile2",
        description: "Deletes a profile and unmaps all its faces through the deprecated profile/profile alias.",
        method: "DELETE",
        path: "/rest/v1.1/profile/profile",
        operationId: "deleteProfile2UsingDELETE",
        inputSchema: z.object({ ...authFields, collectionId, profileId }).strict(),
        run: (input, sdk) => sdk.deleteProfile2(input),
      },
      client
    ),
    defineTool(
      {
        name: "add_profile",
        description: "Creates a new profile with no faces associated to it (empty profile).",
        method: "POST",
        path: "/rest/v1.1/profile/profile",
        operationId: "addProfileUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            collectionId,
            externalId: z.string().min(1).optional().describe("External reference kept outside VisageCloud"),
            screenName: z.string().min(1).optional().describe("Human-readable label for the profile"),
            labels: labels.optional(),
            classificationAttributes: z
              .string()
              .min(1)
              .optional()
              .describe("Comma separated key:value classification attributes"),
            details: z.string().min(1).optional().describe("Comma separated key:value details of the profile"),
          })
          .strict(),
        run: (input, sdk) => sdk.addProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "delete_profile",
        description: "Deletes a profile and unmaps all its faces.",
        method: "DELETE",
        path: "/rest/v1.1/profile/{id}",
        operationId: "deleteProfileUsingDELETE",
        inputSchema: z.object({ ...authFields, collectionId, id: idField }).strict(),
        run: (input, sdk) => sdk.deleteProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_profile",
        description: "Retrieves a profile.",
        method: "GET",
        path: "/rest/v1.1/profile/{id}",
        operationId: "getProfileUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            collectionId,
            withFaces: z.string().min(1).optional().describe("Whether to include the associated faces"),
            id: idField,
          })
          .strict(),
        run: (input, sdk) => sdk.getProfile(input),
      },
      client
    ),
    defineTool(
      {
        name: "update_profile",
        description: "Update an existing profile with a given id.",
        method: "PATCH",
        path: "/rest/v1.1/profile/{id}",
        operationId: "updateProfileUsingPATCH",
        inputSchema: z
          .object({
            ...authFields,
            id: idField,
            collectionId,
            externalId: z.string().min(1).optional().describe("External reference kept outside VisageCloud"),
            screenName: z.string().min(1).optional().describe("Human-readable label for the profile"),
            labels: labels.optional(),
            classificationAttributes: z
              .string()
              .min(1)
              .optional()
              .describe("Comma separated key:value classification attributes"),
            details: z.string().min(1).optional().describe("Comma separated key:value details of the profile"),
          })
          .strict(),
        run: (input, sdk) => sdk.updateProfile(input),
      },
      client
    ),
  ];
}

function streamTools(client: VisageCloudClient): readonly McpTool<unknown>[] {
  return [
    defineTool(
      {
        name: "streams_by_account",
        description: "Show status of all streams from account.",
        method: "GET",
        path: "/rest/v1.1/stream/all",
        operationId: "streamsByAccountUsingGET",
        inputSchema: z.object({ ...authFields }).strict(),
        run: (input, sdk) => sdk.streamsByAccount(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_last_n_attedance",
        description: "Get last N recognized individuals from stream.",
        method: "GET",
        path: "/rest/v1.1/stream/attendance",
        operationId: "getLastNAttedanceUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            streamIds: z.array(z.string().min(1)).optional().describe("The ids of the streams"),
            count: z.number().int().optional().describe("How many frames to retrieve at a time"),
          })
          .strict(),
        run: (input, sdk) => sdk.getLastNAttedance(input),
      },
      client
    ),
    defineTool(
      {
        name: "cleanup_stream",
        description: "Cleanup frames older than specified timeframe.",
        method: "PATCH",
        path: "/rest/v1.1/stream/cleanup",
        operationId: "cleanupStreamUsingPATCH",
        inputSchema: z
          .object({
            ...authFields,
            streamId: z.string().min(1).describe("The id of the stream that will be cleaned up"),
            interval: z.number().int().describe("Frames older than interval (seconds) will be cleaned up"),
          })
          .strict(),
        run: (input, sdk) => sdk.cleanupStream(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_frame_image",
        description: "Get individual frame image as raw JPEG bytes.",
        method: "GET",
        path: "/rest/v1.1/stream/frameImage",
        operationId: "getFrameImageUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            streamId: z.string().min(1).describe("The id of the stream for which the frame will be retrieved"),
            timestamp: z.number().int().describe("Timestamp of the frame to retrieve"),
          })
          .strict(),
        run: (input, sdk) => sdk.getFrameImage(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_last_n_frames",
        description: "Get last processed N frames from stream.",
        method: "GET",
        path: "/rest/v1.1/stream/frames",
        operationId: "getLastNFramesUsingGET",
        inputSchema: z
          .object({
            ...authFields,
            streamId: z.string().min(1).describe("The id of the stream for which the frames will be retrieved"),
            count: z.number().int().optional().describe("How many frames to retrieve at a time"),
            collectionId: collectionId.optional(),
            labels: labels.optional(),
            attributeFilters: attributeFilters.optional(),
          })
          .strict(),
        run: (input, sdk) => sdk.getLastNFrames(input),
      },
      client
    ),
    defineTool(
      {
        name: "start_stream",
        description: "Start existing stream.",
        method: "PATCH",
        path: "/rest/v1.1/stream/start",
        operationId: "startStreamUsingPATCH",
        inputSchema: z
          .object({
            ...authFields,
            streamId: z.string().min(1).describe("The id of the stream that will be started"),
          })
          .strict(),
        run: (input, sdk) => sdk.startStream(input),
      },
      client
    ),
    defineTool(
      {
        name: "stop_stream",
        description: "Stop existing stream.",
        method: "PATCH",
        path: "/rest/v1.1/stream/stop",
        operationId: "stopStreamUsingPATCH",
        inputSchema: z
          .object({
            ...authFields,
            streamId: z.string().min(1).describe("The id of the stream that will be stopped"),
          })
          .strict(),
        run: (input, sdk) => sdk.stopStream(input),
      },
      client
    ),
    defineTool(
      {
        name: "add_stream",
        description: "Create new stream with given name.",
        method: "POST",
        path: "/rest/v1.1/stream/stream",
        operationId: "addStreamUsingPOST",
        inputSchema: z
          .object({
            ...authFields,
            name: z.string().min(1).describe("The name of the stream that will be created"),
            url: z.string().min(1).describe("The url of the stream"),
            ...streamFields,
          })
          .strict(),
        run: (input, sdk) => sdk.addStream(input),
      },
      client
    ),
    defineTool(
      {
        name: "remove_stream",
        description: "Delete existing stream.",
        method: "DELETE",
        path: "/rest/v1.1/stream/{id}",
        operationId: "removeStreamUsingDELETE",
        inputSchema: z
          .object({
            ...authFields,
            id: z.string().min(1).describe("The id of the stream that will be removed"),
          })
          .strict(),
        run: (input, sdk) => sdk.removeStream(input),
      },
      client
    ),
    defineTool(
      {
        name: "get_stream",
        description: "Get an existing stream with a given ID.",
        method: "GET",
        path: "/rest/v1.1/stream/{streamId}",
        operationId: "getStreamUsingGET",
        inputSchema: z.object({ ...authFields, streamId: streamIdField }).strict(),
        run: (input, sdk) => sdk.getStream(input),
      },
      client
    ),
    defineTool(
      {
        name: "update_stream",
        description: "Update an existing stream with a given ID.",
        method: "PATCH",
        path: "/rest/v1.1/stream/{streamId}",
        operationId: "updateStreamUsingPATCH",
        inputSchema: z
          .object({
            ...authFields,
            streamId: streamIdField,
            name: z.string().min(1).optional().describe("The name of the stream that will be updated"),
            url: z.string().min(1).optional().describe("The url of the stream"),
            ...streamFields,
          })
          .strict(),
        run: (input, sdk) => sdk.updateStream(input),
      },
      client
    ),
  ];
}

/**
 * Build the full semantic MCP tool server for the VisageCloud API.
 * Every OpenAPI operation is exposed as a strictly validated tool.
 */
export function createMcpTools(options: ClientOptions = {}): readonly McpTool<unknown>[] {
  const client = new VisageCloudClient(options);
  return [
    ...accountAndAnalysisTools(client),
    ...collectionTools(client),
    ...profileTools(client),
    ...streamTools(client),
  ];
}

export const MCP_TOOLS: readonly McpTool<unknown>[] = createMcpTools();

export function findTool(name: string): McpTool<unknown> | undefined {
  return MCP_TOOLS.find((tool) => tool.name === name);
}
