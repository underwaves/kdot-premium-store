import { getYouTubeEmbedUrl, parseYouTubeUrl } from "./youtube";

export type VideoSource =
  | { type: "drive"; fileId: string; embedUrl: string; rawUrl: string }
  | { type: "drive-folder"; folderId: string; folderUrl: string; rawUrl: string }
  | { type: "youtube"; videoId: string; embedUrl: string; thumbnailUrl: string | null; rawUrl: string }
  | { type: "direct"; url: string }
  | null;

export function parseVideoSource(raw: string | null | undefined): VideoSource {
  const input = (raw ?? "").trim();
  if (!input) return null;

  // 1. Google Drive (file / folder)
  if (input.includes("drive.google.com") || input.includes("docs.google.com")) {
    const fileMatch = input.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch && fileMatch[1]) {
      const fileId = fileMatch[1];
      return {
        type: "drive",
        fileId,
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        rawUrl: input,
      };
    }

    const idMatch = input.match(/[?&]id=([a-zA-Z0-9_-]+)/);
    if (idMatch && idMatch[1]) {
      const fileId = idMatch[1];
      return {
        type: "drive",
        fileId,
        embedUrl: `https://drive.google.com/file/d/${fileId}/preview`,
        rawUrl: input,
      };
    }

    const folderMatch = input.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch && folderMatch[1]) {
      return {
        type: "drive-folder",
        folderId: folderMatch[1],
        folderUrl: input,
        rawUrl: input,
      };
    }
  }

  // 2. YouTube
  const yt = parseYouTubeUrl(input);
  if (yt.videoId) {
    return {
      type: "youtube",
      videoId: yt.videoId,
      embedUrl: getYouTubeEmbedUrl(yt, { autoplay: false }) ?? `https://www.youtube.com/embed/${yt.videoId}`,
      thumbnailUrl: yt.thumbnailUrl,
      rawUrl: input,
    };
  }

  // 3. Direct video format or relative path
  if (/\.(mp4|webm|mov|m4v)(\?.*)?$/i.test(input) || input.startsWith("/media/uploads/")) {
    return {
      type: "direct",
      url: input,
    };
  }

  // 4. Any other URL - treat as direct/embeddable url
  if (/^https?:\/\//i.test(input)) {
    return {
      type: "direct",
      url: input,
    };
  }

  return null;
}
