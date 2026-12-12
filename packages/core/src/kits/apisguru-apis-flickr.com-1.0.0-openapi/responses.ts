/** Response envelopes of the Flickr SDK. */

import type { Album, ContentWrapper, ContextPhoto, Group, License, Person, Photo, Size, Topic, TopicReply } from "./types";

/** OAuth credential pair returned by the token endpoints. */
export interface OAuthTokenResponse {
  readonly oauth_token?: string;
  readonly oauth_token_secret?: string;
  readonly oauth_callback_confirmed?: string;
  readonly fullname?: string;
  readonly username?: string;
  readonly user_nsid?: string;
}

/** Previous/next navigation for a photo inside a collection. */
export interface ContextResponse {
  readonly count?: ContentWrapper;
  readonly prevphoto?: ContextPhoto;
  readonly nextphoto?: ContextPhoto;
  readonly stat?: string;
}

/** Paginated list of photos. */
export interface PhotoPageResponse {
  readonly page?: number;
  readonly pages?: number;
  readonly perpage?: number;
  readonly total?: number;
  readonly photos?: readonly Photo[];
}

/** Photos of a gallery. */
export interface GalleryPhotosResponse {
  readonly photos?: readonly Photo[];
}

/** Photos of a group pool. */
export interface GroupPoolPhotosResponse {
  readonly photos?: readonly Photo[];
}

/** Single discussion reply envelope. */
export interface GroupTopicRepliesResponse {
  readonly reply?: TopicReply;
  readonly stat?: string;
}

/** Single discussion topic envelope. */
export interface GroupTopicResponse {
  readonly topic?: Topic;
  readonly stat?: string;
}

/** Paginated list of group discussion topics. */
export interface GroupTopicsResponse {
  readonly page?: number;
  readonly pages?: number;
  readonly per_page?: number;
  readonly total?: number;
  readonly topics?: readonly Topic[];
  readonly name?: string;
  readonly members?: number;
  readonly privacy?: number;
  readonly lang?: string;
  readonly ispoolmoderated?: boolean;
  readonly iconfarm?: number;
  readonly iconserver?: number;
}

/** Single group envelope. */
export interface GroupResponse {
  readonly group?: Group;
  readonly stat?: string;
}

/** Single person envelope. */
export interface PersonResponse {
  readonly person?: Person;
  readonly stat?: string;
}

/** Single photo envelope. */
export interface PhotoResponse {
  readonly photo?: Photo;
  readonly stat?: string;
}

/** One EXIF record of a photo. */
export interface ExifEntry {
  readonly tagspace?: string;
  readonly tagspaceid?: string;
  readonly tag?: string;
  readonly label?: string;
  readonly raw?: ContentWrapper;
}

/** EXIF/TIFF/GPS payload of a photo. */
export interface PhotoExifResponse {
  readonly photo?: {
    readonly id?: string;
    readonly secret?: string;
    readonly server?: string;
    readonly farm?: string;
    readonly camera?: string;
    readonly exif?: readonly ExifEntry[];
  };
  readonly stat?: string;
}

/** Size collection of a photo. */
export interface SizeCollection {
  readonly canblog?: number;
  readonly canprint?: number;
  readonly candownload?: number;
  readonly sizes?: readonly Size[];
}

/** Sizes payload of a photo. */
export interface PhotoSizesResponse {
  readonly sizes?: SizeCollection;
  readonly stat?: string;
}

/** License catalogue. */
export interface LicenseResponse {
  readonly licenses?: { readonly license?: readonly License[] };
  readonly stat?: string;
}

/** Paginated list of albums. */
export interface AlbumPageResponse {
  readonly page?: number;
  readonly pages?: number;
  readonly perpage?: number;
  readonly total?: number;
  readonly photosets?: readonly Album[];
}

/** Photos of a single album. */
export interface AlbumPhotosResponse {
  readonly photoset?: readonly Photo[];
}

/** Echo payload of `flickr.test.echo`. */
export interface EchoResponse {
  readonly echo?: ContentWrapper;
}

/** Result of a photo upload. */
export interface UploadResponse {
  readonly stat?: string;
  readonly photo_id?: string;
}
