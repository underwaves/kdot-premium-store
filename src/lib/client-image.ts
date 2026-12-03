"use client";

export type ImagePrepOptions = {
  maxDimension?: number;
  quality?: number;
  maxBytesThreshold?: number;
};

/**
 * Prepares an image file for uploading:
 * - Automatically downscales oversized camera photos (e.g. 10MB-25MB) to max 2560px JPEG (~500KB-1.5MB)
 *   in the browser before upload to prevent network timeouts and Cloudflare 413 errors.
 * - Converts browser-decoded images (including Safari HEIC) to standard JPEG.
 * - Preserves animated GIFs and SVGs without alteration.
 * - Skips re-compression if the file is already under threshold (<= 2.5 MB and <= 2560px).
 */
export async function prepareImageForUpload(
  file: File,
  options: ImagePrepOptions = {},
): Promise<File> {
  if (typeof window === "undefined") return file;
  if (!file || !(file instanceof File)) return file;

  const maxDimension = options.maxDimension ?? 2560;
  const quality = options.quality ?? 0.88;
  const maxBytesThreshold = options.maxBytesThreshold ?? 2.5 * 1024 * 1024; // 2.5 MB

  const lowerName = file.name.toLowerCase();
  const lowerType = (file.type || "").toLowerCase();

  // Keep GIFs and SVGs as-is to avoid losing frames or vector data
  if (lowerType === "image/gif" || lowerName.endsWith(".gif")) return file;
  if (lowerType === "image/svg+xml" || lowerName.endsWith(".svg")) return file;

  // If already small and not HEIC, let it pass through
  const isHeic =
    lowerType.includes("heic") ||
    lowerType.includes("heif") ||
    lowerName.endsWith(".heic") ||
    lowerName.endsWith(".heif");

  return new Promise<File>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        const { naturalWidth, naturalHeight } = img;

        // If file is already compact and within dimensions, skip canvas
        if (
          !isHeic &&
          file.size <= maxBytesThreshold &&
          naturalWidth <= maxDimension &&
          naturalHeight <= maxDimension
        ) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        // Calculate proportional scale
        let targetWidth = naturalWidth;
        let targetHeight = naturalHeight;
        if (targetWidth > maxDimension || targetHeight > maxDimension) {
          if (targetWidth > targetHeight) {
            targetHeight = Math.round((targetHeight * maxDimension) / targetWidth);
            targetWidth = maxDimension;
          } else {
            targetWidth = Math.round((targetWidth * maxDimension) / targetHeight);
            targetHeight = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          resolve(file);
          return;
        }

        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        URL.revokeObjectURL(objectUrl);

        // Decide output format: PNG only if original is PNG and didn't need downscaling
        const outFormat =
          lowerType === "image/png" && file.size < maxBytesThreshold && !isHeic
            ? "image/png"
            : "image/jpeg";

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              resolve(file);
              return;
            }
            const outExt = outFormat === "image/png" ? ".png" : ".jpg";
            const baseName = file.name.replace(/\.[^.]+$/, "");
            const newName = `${baseName}${outExt}`;
            const optimizedFile = new File([blob], newName, {
              type: outFormat,
              lastModified: Date.now(),
            });
            resolve(optimizedFile);
          },
          outFormat,
          quality,
        );
      } catch {
        URL.revokeObjectURL(objectUrl);
        resolve(file);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      if (isHeic) {
        reject(
          new Error(
            "เบราว์เซอร์นี้ไม่รองรับการเปิดไฟล์ HEIC จาก iPhone กรุณาเลือกไฟล์ JPG, PNG หรือ WebP แทนนะคะ",
          ),
        );
      } else {
        reject(new Error(`ไม่สามารถอ่านไฟล์รูปภาพ "${file.name}" ได้ กรุณาตรวจสอบไฟล์รูปภาพอีกครั้ง`));
      }
    };

    img.src = objectUrl;
  });
}

export type UploadResult = {
  ok: boolean;
  key?: string;
  url?: string;
  width?: number | null;
  height?: number | null;
  error?: string;
};

/**
 * Safely parses the upload endpoint response, preventing SyntaxError when the server
 * returns HTML (e.g. Cloudflare 413 Entity Too Large, 502 Bad Gateway, 524 Timeout).
 */
export async function parseUploadResponse(res: Response): Promise<UploadResult> {
  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  if (contentType.includes("application/json")) {
    try {
      const data = (await res.json()) as {
        key?: string;
        url?: string;
        width?: number | null;
        height?: number | null;
        error?: string;
      };
      if (!res.ok || !data.key) {
        return { ok: false, error: data.error || `อัปโหลดไม่สำเร็จ (รหัส ${res.status})` };
      }
      return { ok: true, key: data.key, url: data.url, width: data.width, height: data.height };
    } catch {
      return { ok: false, error: "ไม่สามารถแปลงข้อมูลผลการอัปโหลดได้" };
    }
  }

  // Fallback for non-JSON response (e.g. Cloudflare HTML error)
  if (res.status === 413) {
    return { ok: false, error: "ไฟล์รูปภาพใหญ่เกินขนาดที่ระบบรองรับ (สูงสุด 16 MB)" };
  }
  if (res.status === 415) {
    return { ok: false, error: "รูปแบบไฟล์รูปภาพไม่ถูกต้อง (รองรับ JPG, PNG, WebP, GIF, AVIF)" };
  }
  if (res.status === 401) {
    return { ok: false, error: "เซสชันผู้ดูแลหมดอายุ กรุณาเข้าสู่ระบบใหม่" };
  }
  return { ok: false, error: `เซิร์ฟเวอร์ตอบกลับรหัสข้อผิดพลาด ${res.status}` };
}
