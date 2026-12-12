/**
 * Table-driven client of the Azure Content Moderator API: every operation is
 * one route row dispatched through the shared retrying transport.
 */
import { ContentModeratorTransport, toBlob } from "./transport";
import { segment } from "./guards";
import { ROUTES } from "./routes";
import type {
  AddImageParams,
  ClientOptions,
  CreateJobParams,
  FramesParams,
  ImageParams,
  JobParams,
  ListImageParams,
  ListParams,
  RequestOptions,
  ReviewsParams,
  ReviewParams,
  SingleTermParams,
  TeamParams,
  TermParams,
  TermQueryParams,
  TextParams,
  VideoFrameParams,
} from "./params";
import type {
  BlobLike,
  DetectedLanguage,
  Evaluate,
  FoundFaces,
  Frames,
  Image,
  ImageIds,
  ImageList,
  ImageUrlBody,
  Job,
  JobContent,
  JobId,
  ListBody,
  MatchResponse,
  OCR,
  QueryValue,
  RefreshIndex,
  Review,
  ReviewInput,
  ReviewList,
  Screen,
  TermList,
  TranscriptModerationEntry,
  VideoFrameInput,
  VideoReviewInput,
} from "./types";

/** One OpenAPI operation exposed by this SDK. */
export interface EndpointSpec {
  readonly method: string;
  readonly path: string;
  readonly operationId: string;
}

const IMG_LISTS = "/contentmoderator/lists/v1.0/imagelists";
const TERM_LISTS = "/contentmoderator/lists/v1.0/termlists";
const MODERATE = "/contentmoderator/moderate/v1.0/Process";
const TEAMS = "/contentmoderator/review/v1.0/teams";
const EVALUATE = `${MODERATE}Image/Evaluate`;
const FIND_FACES = `${MODERATE}Image/FindFaces`;
const MATCH = `${MODERATE}Image/Match`;
const OCR_PATH = `${MODERATE}Image/OCR`;
const DETECT_LANGUAGE = `${MODERATE}Text/DetectLanguage`;
const SCREEN = `${MODERATE}Text/Screen/`;

/** 100% of the operations defined in `paths` of the OpenAPI document. */
export const SDK_ENDPOINTS: readonly EndpointSpec[] = ROUTES.map((route) => {
  const cut = route.indexOf(" ");
  const method = route.slice(0, cut);
  const path = route.slice(cut + 1);
  return { method, path, operationId: `${method}_${path}` };
});

/**
 * Typed client for the Azure Content Moderator API.
 *
 * @example
 * const client = new OrchidClient({ subscriptionKey });
 * const result = await client.textModerationScreenText({}, "text to screen");
 */
export class OrchidClient extends ContentModeratorTransport {
  constructor(options: ClientOptions = {}) {
    super(options);
  }

  // ---------------------------------------------------------------- image lists

  listManagementImageListsGetAll(o: RequestOptions = {}): Promise<readonly ImageList[]> {
    return this.request("GET", IMG_LISTS, o);
  }

  listManagementImageListsCreate(body: ListBody, o: RequestOptions = {}): Promise<ImageList> {
    return this.request("POST", IMG_LISTS, o, {}, body);
  }

  listManagementImageListsDelete(p: ListParams, o: RequestOptions = {}): Promise<string> {
    return this.request("DELETE", this.il(p), o);
  }

  listManagementImageListsGetDetails(p: ListParams, o: RequestOptions = {}): Promise<ImageList> {
    return this.request("GET", this.il(p), o);
  }

  listManagementImageListsUpdate(p: ListParams, body: ListBody, o: RequestOptions = {}): Promise<ImageList> {
    return this.request("PUT", this.il(p), o, {}, body);
  }

  listManagementImageListsRefreshIndex(p: ListParams, o: RequestOptions = {}): Promise<RefreshIndex> {
    return this.request("POST", `${this.il(p)}/RefreshIndex`, o);
  }

  listManagementImageDeleteAllImages(p: ListParams, o: RequestOptions = {}): Promise<string> {
    return this.request("DELETE", `${this.il(p)}/images`, o);
  }

  listManagementImageGetAllImageIds(p: ListParams, o: RequestOptions = {}): Promise<ImageIds> {
    return this.request("GET", `${this.il(p)}/images`, o);
  }

  listManagementImageAddImage(p: AddImageParams, o: RequestOptions = {}): Promise<Image> {
    return this.request("POST", `${this.il(p)}/images`, o, { tag: p.tag, label: p.label });
  }

  listManagementImageAddImageFileInput(p: AddImageParams, image: BlobLike, o: RequestOptions = {}): Promise<Image> {
    const blob = toBlob(image);
    return this.request(
      "POST",
      `${this.il(p)}/images`,
      { ...o, contentType: o.contentType ?? blob.type },
      { overload: "stream", tag: p.tag, label: p.label },
      blob
    );
  }

  listManagementImageAddImageUrlInput(p: AddImageParams, body: ImageUrlBody, o: RequestOptions = {}): Promise<Image> {
    return this.request("POST", `${this.il(p)}/images`, o, { overload: "url", tag: p.tag, label: p.label }, body);
  }

  listManagementImageDeleteImage(p: ListImageParams, o: RequestOptions = {}): Promise<string> {
    return this.request("DELETE", `${this.il(p)}/images/${segment(p.ImageId)}`, o);
  }

  // ---------------------------------------------------------------- term lists

  listManagementTermListsGetAll(o: RequestOptions = {}): Promise<readonly TermList[]> {
    return this.request("GET", TERM_LISTS, o);
  }

  listManagementTermListsCreate(body: ListBody, o: RequestOptions = {}): Promise<TermList> {
    return this.request("POST", TERM_LISTS, o, {}, body);
  }

  listManagementTermListsDelete(p: ListParams, o: RequestOptions = {}): Promise<string> {
    return this.request("DELETE", this.tl(p), o);
  }

  listManagementTermListsGetDetails(p: ListParams, o: RequestOptions = {}): Promise<TermList> {
    return this.request("GET", this.tl(p), o);
  }

  listManagementTermListsUpdate(p: ListParams, body: ListBody, o: RequestOptions = {}): Promise<TermList> {
    return this.request("PUT", this.tl(p), o, {}, body);
  }

  listManagementTermListsRefreshIndex(p: TermParams, o: RequestOptions = {}): Promise<RefreshIndex> {
    return this.request("POST", `${this.tl(p)}/RefreshIndex`, o, { language: p.language });
  }

  listManagementTermDeleteAllTerms(p: TermParams, o: RequestOptions = {}): Promise<string | undefined> {
    return this.request("DELETE", `${this.tl(p)}/terms`, o, { language: p.language });
  }

  listManagementTermGetAllTerms(p: TermQueryParams, o: RequestOptions = {}): Promise<unknown> {
    return this.request("GET", `${this.tl(p)}/terms`, o, {
      language: p.language,
      offset: p.offset,
      limit: p.limit,
    });
  }

  listManagementTermDeleteTerm(p: SingleTermParams, o: RequestOptions = {}): Promise<string | undefined> {
    return this.request("DELETE", this.single(p), o, { language: p.language });
  }

  listManagementTermAddTerm(p: SingleTermParams, o: RequestOptions = {}): Promise<undefined> {
    return this.request("POST", this.single(p), o, { language: p.language });
  }

  // ---------------------------------------------------------------- image moderation

  imageModerationEvaluate(p: ImageParams = {}, o: RequestOptions = {}): Promise<Evaluate> {
    return this.img(EVALUATE, p, o);
  }

  imageModerationEvaluateFileInput(image: BlobLike, p: ImageParams = {}, o: RequestOptions = {}): Promise<Evaluate> {
    return this.img(EVALUATE, p, o, image);
  }

  imageModerationEvaluateUrlInput(body: ImageUrlBody, p: ImageParams = {}, o: RequestOptions = {}): Promise<Evaluate> {
    return this.img(EVALUATE, p, o, undefined, body);
  }

  imageModerationFindFaces(p: ImageParams = {}, o: RequestOptions = {}): Promise<FoundFaces> {
    return this.img(FIND_FACES, p, o);
  }

  imageModerationFindFacesFileInput(image: BlobLike, p: ImageParams = {}, o: RequestOptions = {}): Promise<FoundFaces> {
    return this.img(FIND_FACES, p, o, image);
  }

  imageModerationFindFacesUrlInput(
    body: ImageUrlBody,
    p: ImageParams = {},
    o: RequestOptions = {}
  ): Promise<FoundFaces> {
    return this.img(FIND_FACES, p, o, undefined, body);
  }

  imageModerationMatch(p: ImageParams = {}, o: RequestOptions = {}): Promise<MatchResponse> {
    return this.img(MATCH, p, o);
  }

  imageModerationMatchFileInput(image: BlobLike, p: ImageParams = {}, o: RequestOptions = {}): Promise<MatchResponse> {
    return this.img(MATCH, p, o, image);
  }

  imageModerationMatchUrlInput(
    body: ImageUrlBody,
    p: ImageParams = {},
    o: RequestOptions = {}
  ): Promise<MatchResponse> {
    return this.img(MATCH, p, o, undefined, body);
  }

  imageModerationOCR(p: ImageParams = {}, o: RequestOptions = {}): Promise<OCR> {
    return this.img(OCR_PATH, p, o);
  }

  imageModerationOCRFileInput(image: BlobLike, p: ImageParams = {}, o: RequestOptions = {}): Promise<OCR> {
    return this.img(OCR_PATH, p, o, image);
  }

  imageModerationOCRUrlInput(body: ImageUrlBody, p: ImageParams = {}, o: RequestOptions = {}): Promise<OCR> {
    return this.img(OCR_PATH, p, o, undefined, body);
  }

  // ---------------------------------------------------------------- text moderation

  textModerationDetectLanguage(body: string, o: RequestOptions = {}): Promise<DetectedLanguage> {
    return this.request("POST", DETECT_LANGUAGE, this.textOptions(o), {}, body);
  }

  textModerationScreenText(p: TextParams, body: string, o: RequestOptions = {}): Promise<Screen> {
    return this.request(
      "POST",
      SCREEN,
      this.textOptions(o),
      { language: p.language, autocorrect: p.autocorrect, PII: p.PII, listId: p.listId, classify: p.classify },
      body
    );
  }

  // ---------------------------------------------------------------- reviews

  reviewsCreateJob(p: CreateJobParams, body: JobContent, o: RequestOptions = {}): Promise<JobId> {
    return this.request(
      "POST",
      this.team(p, "jobs"),
      o,
      {
        ContentType: p.ContentType,
        ContentId: p.ContentId,
        WorkflowName: p.WorkflowName,
        CallBackEndpoint: p.CallBackEndpoint,
      },
      body
    );
  }

  reviewsGetJobDetails(p: JobParams, o: RequestOptions = {}): Promise<Job> {
    return this.request("GET", `${this.team(p, "jobs")}/${segment(p.JobId)}`, o);
  }

  reviewsCreateReviews(p: ReviewsParams, body: readonly ReviewInput[], o: RequestOptions = {}): Promise<ReviewList> {
    return this.request("POST", this.team(p, "reviews"), o, { subTeam: p.subTeam }, body);
  }

  reviewsCreateVideoReviews(
    p: ReviewsParams,
    body: readonly VideoReviewInput[],
    o: RequestOptions = {}
  ): Promise<ReviewList> {
    return this.request("POST", this.team(p, "reviews"), o, { overload: "video", subTeam: p.subTeam }, body);
  }

  reviewsGetReview(p: ReviewParams, o: RequestOptions = {}): Promise<Review> {
    return this.request("GET", this.rv(p), o);
  }

  reviewsGetVideoFrames(p: FramesParams, o: RequestOptions = {}): Promise<Frames> {
    return this.request("GET", `${this.rv(p)}/frames`, o, {
      startSeed: p.startSeed,
      noOfRecords: p.noOfRecords,
      filter: p.filter,
    });
  }

  reviewsAddVideoFrame(p: VideoFrameParams, o: RequestOptions = {}): Promise<undefined> {
    return this.request("POST", `${this.rv(p)}/frames`, o, { timescale: p.timescale }, o.body);
  }

  reviewsAddVideoFrameStream(
    p: VideoFrameParams,
    frameImageZip: BlobLike,
    frameMetadata: string,
    o: RequestOptions = {}
  ): Promise<undefined> {
    const form = new FormData();
    form.set("frameImageZip", toBlob(frameImageZip), "frames.zip");
    form.set("frameMetadata", frameMetadata);
    return this.request("POST", `${this.rv(p)}/frames`, o, { overload: "stream", timescale: p.timescale }, form);
  }

  reviewsAddVideoFrameUrl(
    p: VideoFrameParams,
    body: readonly VideoFrameInput[],
    o: RequestOptions = {}
  ): Promise<undefined> {
    return this.request("POST", `${this.rv(p)}/frames`, o, { overload: "url", timescale: p.timescale }, body);
  }

  reviewsPublishVideoReview(p: ReviewParams, o: RequestOptions = {}): Promise<undefined> {
    return this.request("POST", `${this.rv(p)}/publish`, o);
  }

  reviewsAddVideoTranscript(p: ReviewParams, transcript: string, o: RequestOptions = {}): Promise<undefined> {
    return this.request("PUT", `${this.rv(p)}/transcript`, this.textOptions(o), {}, transcript);
  }

  reviewsAddVideoTranscriptModerationResult(
    p: ReviewParams,
    body: readonly TranscriptModerationEntry[],
    o: RequestOptions = {}
  ): Promise<undefined> {
    return this.request("PUT", `${this.rv(p)}/transcriptmoderationresult`, o, {}, body);
  }

  // ---------------------------------------------------------------- path helpers

  private il(p: ListParams): string {
    return `${IMG_LISTS}/${segment(p.listId)}`;
  }

  private tl(p: ListParams): string {
    return `${TERM_LISTS}/${segment(p.listId)}`;
  }

  private single(p: SingleTermParams): string {
    return `${this.tl(p)}/terms/${segment(p.term)}`;
  }

  private team(p: TeamParams, suffix: string): string {
    return `${TEAMS}/${segment(p.teamName)}/${suffix}`;
  }

  private rv(p: ReviewParams): string {
    return `${this.team(p, "reviews")}/${segment(p.reviewId)}`;
  }

  private img<T>(path: string, p: ImageParams, o: RequestOptions, file?: BlobLike, url?: ImageUrlBody): Promise<T> {
    const query: Record<string, QueryValue> = {
      language: p.language,
      CacheImage: p.CacheImage,
      enhanced: p.enhanced,
      listId: p.listId,
    };
    if (url !== undefined) {
      return this.request("POST", path, o, { ...query, overload: "url" }, url);
    }
    if (file !== undefined) {
      const blob = toBlob(file);
      return this.request(
        "POST",
        path,
        { ...o, contentType: o.contentType ?? blob.type },
        { ...query, overload: "stream" },
        blob
      );
    }
    return this.request("POST", path, o, query, o.body);
  }
}

/** Convenience factory mirroring `new OrchidClient(options)`. */
export function createClient(options: ClientOptions = {}): OrchidClient {
  return new OrchidClient(options);
}

/** Narrowing helper for transport failures. */
export function isApiError(value: unknown): value is Error {
  return value instanceof Error;
}

/** Narrowing helper for plain JSON objects returned by the API. */
export function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Redact known secrets from a message before it is logged or surfaced. */
export function redactSecrets(message: string, secrets: readonly (string | undefined)[]): string {
  let out = message;
  for (const secret of secrets) {
    if (secret !== undefined && secret.length >= 4) {
      out = out.split(secret).join("[redacted]");
    }
  }
  return out;
}
