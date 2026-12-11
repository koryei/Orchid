/**
 * Typed operation surface of {@link WhatsAppClient}.
 *
 * These declarations are pure types: they are erased by the compiler, so the
 * runtime implementation can stay a compact, table-driven dispatcher while
 * callers keep full per-operation TypeScript signatures.
 */
import type {
  ApplicationSettings,
  BackupSettingsRequest,
  BackupSettingsResponse,
  BusinessProfile,
  CheckContactRequest,
  CheckContactResponse,
  CheckHealthResponse,
  CreateGroupRequest,
  CreateUserRequest,
  DetailedUserResponse,
  EnableTwoStepRequest,
  GetBusinessProfileResponse,
  GetMediaProvidersResponse,
  GetProfileAboutResponse,
  GroupAdminRequest,
  GroupInviteResponse,
  GroupResponse,
  GroupsResponse,
  JsonObject,
  LoginAdminRequest,
  MarkMessageAsReadRequest,
  MediaProvider,
  MessageResponse,
  ProfileAbout,
  RegisterAccountRequest,
  RemoveGroupParticipantRequest,
  RequestCodeRequest,
  RequestCodeResponse,
  ResponseEnvelope,
  RestoreSettingsRequest,
  SendMessageRequest,
  SetShardsRequest,
  UpdateGroupInfoRequest,
  UpdateUserRequest,
  UploadMediaResponse,
  UserLoginResponse,
  UserResponse,
} from "./types";

/** Every operation of the WhatsApp Business API 1.0 document. */
export interface WhatsAppOperations {
  // registration & account
  requestCode(body: RequestCodeRequest): Promise<RequestCodeResponse>;
  setShards(body: SetShardsRequest): Promise<void>;
  registerAccount(body: RegisterAccountRequest): Promise<void>;
  // certificates
  uploadCertificate(certificate: string): Promise<void>;
  downloadCaCertificate(): Promise<string>;
  deleteWebhookCaCertificate(): Promise<void>;
  downloadWebhookCaCertificate(): Promise<string>;
  uploadWebhookCaCertificate(certificate?: string): Promise<void>;
  // contacts
  checkContact(body: CheckContactRequest): Promise<CheckContactResponse>;
  // groups
  getAllGroups(): Promise<GroupsResponse>;
  createGroup(body: CreateGroupRequest): Promise<GroupsResponse>;
  getGroupInfo(groupId: string): Promise<GroupResponse>;
  updateGroupInfo(groupId: string, body: UpdateGroupInfoRequest): Promise<void>;
  demoteGroupAdmin(groupId: string, body: GroupAdminRequest): Promise<void>;
  promoteToGroupAdmin(groupId: string, body: GroupAdminRequest): Promise<void>;
  deleteGroupIcon(groupId: string, file?: Blob): Promise<void>;
  getGroupIconBinary(groupId: string): Promise<ArrayBuffer>;
  setGroupIcon(groupId: string, file?: Blob): Promise<void>;
  deleteGroupInvite(groupId: string): Promise<void>;
  getGroupInvite(groupId: string): Promise<GroupInviteResponse>;
  leaveGroup(groupId: string): Promise<void>;
  removeGroupParticipant(groupId: string, body: RemoveGroupParticipantRequest): Promise<void>;
  // health, metrics & stats
  checkHealth(query?: Record<string, string>): Promise<CheckHealthResponse>;
  getMetrics(format?: string): Promise<JsonObject | string>;
  getAppStats(format?: string): Promise<JsonObject | string>;
  getDbStats(format?: string): Promise<JsonObject | string>;
  getSupportInfo(query?: Record<string, string>): Promise<JsonObject>;
  // media & messages
  uploadMedia(file: Blob | string, contentType?: string): Promise<UploadMediaResponse>;
  deleteMedia(mediaId: string): Promise<void>;
  downloadMedia(mediaId: string): Promise<JsonObject>;
  sendMessage(body: SendMessageRequest): Promise<MessageResponse>;
  markMessageAsRead(messageId: string, body: MarkMessageAsReadRequest): Promise<void>;
  // settings
  disableTwoStep(): Promise<void>;
  enableTwoStep(body: EnableTwoStepRequest): Promise<void>;
  resetApplicationSettings(): Promise<void>;
  getApplicationSettings(): Promise<ApplicationSettings>;
  updateApplicationSettings(body: ApplicationSettings): Promise<ResponseEnvelope>;
  getMediaProviders(): Promise<GetMediaProvidersResponse>;
  updateMediaProviders(providers: MediaProvider[]): Promise<void>;
  deleteMediaProviders(providerName: string): Promise<void>;
  backupSettings(body: BackupSettingsRequest): Promise<BackupSettingsResponse>;
  getBusinessProfile(): Promise<GetBusinessProfileResponse>;
  updateBusinessProfile(body: BusinessProfile): Promise<void>;
  getProfileAbout(): Promise<GetProfileAboutResponse>;
  updateProfileAbout(body: ProfileAbout): Promise<void>;
  deleteProfilePhoto(): Promise<void>;
  getProfilePhoto(format?: string): Promise<ArrayBuffer | JsonObject>;
  updateProfilePhoto(file?: Blob): Promise<void>;
  restoreSettings(body: RestoreSettingsRequest): Promise<void>;
  // users
  createUser(body: CreateUserRequest): Promise<UserResponse>;
  loginUser(body?: LoginAdminRequest): Promise<UserLoginResponse>;
  logoutUser(): Promise<void>;
  deleteUser(userUsername: string): Promise<UserResponse>;
  getUser(userUsername: string): Promise<DetailedUserResponse>;
  updateUser(userUsername: string, body: UpdateUserRequest): Promise<UserResponse>;
}
