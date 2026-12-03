"use client";

import { useActionState, useState } from "react";
import { StatusBanner, SubmitButton } from "@/components/admin/AdminUi";
import type { HomeVideoItem } from "@/db/schema";
import { saveHomeVideosAction } from "@/lib/admin/actions";
import type { ActionState } from "@/lib/admin/auth-actions";
import { parseVideoSource } from "@/lib/video";

const emptyState: ActionState = { ok: false };

export function VideosManager({ initialVideos }: { initialVideos: HomeVideoItem[] }) {
  const [state, action] = useActionState(saveHomeVideosAction, emptyState);
  const [videos, setVideos] = useState<HomeVideoItem[]>(initialVideos);
  const [newLinkInput, setNewLinkInput] = useState("");
  const [uploadingPosterIdx, setUploadingPosterIdx] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [dirtyNotice, setDirtyNotice] = useState(false);

  async function uploadPosterFile(file: File): Promise<string | null> {
    const fd = new FormData();
    fd.set("kind", "image");
    fd.set("file", file);
    const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
    const data = (await res.json()) as { url?: string; error?: string };
    if (!res.ok || !data.url) {
      setErrorMsg(data.error || "อัปโหลดภาพปกวิดีโอไม่สำเร็จ");
      return null;
    }
    return data.url;
  }

  function handleAddByLink() {
    const trimmed = newLinkInput.trim();
    if (!trimmed) {
      setErrorMsg("กรุณาวางลิงก์ Google Drive หรือ YouTube ก่อนกดเพิ่มคลิป");
      return;
    }
    setErrorMsg(null);
    const vSource = parseVideoSource(trimmed);
    let defaultTitle = "ตัวอย่างวิดีโอจากทางร้าน";
    let defaultRatio = "9/16";
    if (vSource?.type === "drive") {
      defaultTitle = "คลิปตัวอย่างผลงาน (Google Drive)";
    } else if (vSource?.type === "youtube") {
      defaultTitle = "คลิปตัวอย่างผลงาน (YouTube)";
      if (!trimmed.includes("/shorts/")) {
        defaultRatio = "16/9";
      }
    }

    setVideos((prev) => [
      ...prev,
      {
        title: defaultTitle,
        caption: "ผลงานตัดต่อวิดีโอจากทางร้าน",
        url: trimmed,
        aspectRatio: defaultRatio,
      },
    ]);
    setNewLinkInput("");
    setDirtyNotice(true);
  }

  async function handleUploadPoster(idx: number, file: File | undefined) {
    if (!file) return;
    setErrorMsg(null);
    setUploadingPosterIdx(idx);
    try {
      const url = await uploadPosterFile(file);
      if (url) {
        setVideos((prev) => prev.map((item, i) => (i === idx ? { ...item, posterUrl: url } : item)));
        setDirtyNotice(true);
      }
    } catch {
      setErrorMsg("เกิดข้อผิดพลาดระหว่างอัปโหลดภาพปก");
    } finally {
      setUploadingPosterIdx(null);
    }
  }

  function moveItem(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= videos.length) return;
    setVideos((prev) => {
      const next = [...prev];
      const [moved] = next.splice(idx, 1);
      next.splice(target, 0, moved);
      return next;
    });
    setDirtyNotice(true);
  }

  const validVideos = videos.filter((v) => v.title.trim() && v.url.trim());

  return (
    <form action={action} onSubmit={() => setDirtyNotice(false)} className="space-y-6">
      <StatusBanner state={state} />

      <input type="hidden" name="homeVideos" value={JSON.stringify(validVideos)} />

      {/* Google Drive / Video Link Section */}
      <div className="rounded-2xl border border-[#F4CBD4] bg-surface p-6 sm:p-7 shadow-[0_4px_24px_-8px_rgba(244,203,212,0.45)]">
        <div className="flex flex-col items-center text-center">
          <div className="mx-auto flex size-14 items-center justify-center rounded-2xl border border-[#F4CBD4] bg-[#FFF5F7] shadow-xs">
            <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
              <path
                fill="#E56285"
                d="M7.71 3.5L1.15 15l3.43 5.95L11.13 9.45 7.71 3.5zm8.58 0H8.86l6.56 11.35h7.43L16.29 3.5zm-1.15 12.5H7.29l-3.43 5.95h15.28l3.43-5.95h-7.43z"
              />
            </svg>
          </div>
          <h2 className="t-headline mt-3 text-lg sm:text-xl text-[#66545A]">
            เพิ่มคลิปวิดีโอตัวอย่างด้วยลิงก์ Google Drive
          </h2>
          <p className="mx-auto mt-1 max-w-lg text-xs leading-relaxed text-muted">
            วางลิงก์ไฟล์วิดีโอจาก Google Drive (ตั้งค่าแชร์เป็น &ldquo;ทุกคนที่มีลิงก์ดูได้&rdquo;) หรือลิงก์ YouTube เพื่อนำมาแสดงบนหน้าแรกทันที ไม่จำกัดขนาดไฟล์
          </p>
        </div>

        {/* Quick Add Form */}
        <div className="mx-auto mt-5 flex max-w-2xl flex-col sm:flex-row gap-2.5">
          <input
            type="text"
            value={newLinkInput}
            onChange={(e) => setNewLinkInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddByLink();
              }
            }}
            placeholder="วางลิงก์ เช่น https://drive.google.com/file/d/... หรือ https://youtu.be/..."
            className="field flex-1 bg-white text-xs"
          />
          <button
            type="button"
            onClick={handleAddByLink}
            className="btn btn-primary min-h-10 px-5 text-xs whitespace-nowrap shadow-xs"
          >
            + เพิ่มคลิปจากลิงก์
          </button>
        </div>

        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-3 text-[11px] text-[#A18C91]">
          <span className="flex items-center gap-1">
            <span className="text-[#E56285]">✓</span> รองรับ Google Drive (ลิงก์ /file/d/...)
          </span>
          <span className="flex items-center gap-1">
            <span className="text-[#E56285]">✓</span> รองรับ YouTube & Shorts
          </span>
          <button
            type="button"
            onClick={() => {
              setVideos((prev) => [...prev, { title: "", caption: "", url: "" }]);
              setDirtyNotice(true);
            }}
            className="text-[#8D6874] underline hover:text-[#66545A]"
          >
            + เพิ่มรายการเปล่า
          </button>
        </div>

        {/* Drive Instructions Box */}
        <div className="mx-auto mt-4 max-w-2xl rounded-xl border border-[#F4CBD4] bg-[#FFFAFA] p-3.5 sm:p-4 text-xs text-[#66545A] text-left">
          <div className="flex items-center gap-1.5 font-bold text-[#D45879] mb-1.5">
            <span>📌</span> วิธีนำลิงก์จาก Google Drive มาใส่ (ให้เล่นคลิปบนเว็บได้):
          </div>
          <ol className="space-y-1.5 text-[11.5px] leading-relaxed text-[#66545A]">
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-[#D45879] shrink-0">1.</span>
              <span>เปิดไฟล์วิดีโอบน Google Drive → คลิกขวาหรือกดปุ่ม <strong>&ldquo;แชร์&rdquo; (Share)</strong></span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-[#D45879] shrink-0">2.</span>
              <span>ตรงหัวข้อการเข้าถึงทั่วไป เปลี่ยนจาก &ldquo;จำกัด&rdquo; เป็น <strong>&ldquo;ทุกคนที่มีลิงก์&rdquo; (Anyone with the link)</strong> และมีสิทธิ์ดู</span>
            </li>
            <li className="flex items-start gap-1.5">
              <span className="font-bold text-[#D45879] shrink-0">3.</span>
              <span>กดปุ่ม <strong>&ldquo;คัดลอกลิงก์&rdquo; (Copy link)</strong> แล้วนำมาวางในช่องด้านบนได้เลยค่ะ ♡</span>
            </li>
          </ol>
        </div>
      </div>

      {errorMsg ? (
        <p className="rounded-xl border border-[#F4CBD4] bg-[#FCECEF] px-4 py-2.5 text-xs font-medium text-[#8D4B5A]">
          {errorMsg}
        </p>
      ) : null}

      {dirtyNotice ? (
        <p className="rounded-xl border border-[#F4CBD4] bg-[#FFF4F6] px-4 py-2.5 text-xs font-medium text-[#66545A]">
          มีการเปลี่ยนแปลงรายการวิดีโอ — อย่าลืมกดปุ่ม &ldquo;บันทึกตัวอย่าง VDO หน้าแรก&rdquo; ด้านล่างเพื่อให้แสดงบนหน้าร้านนะคะ
        </p>
      ) : null}

      {/* Video List */}
      {videos.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-10 text-center text-sm text-muted">
          ยังไม่มีวิดีโอตัวอย่างในรายการ วางลิงก์ Google Drive ด้านบนเพื่อเพิ่มคลิปแรกของร้านได้เลย
        </div>
      ) : (
        <div className="space-y-4">
          {videos.map((v, idx) => {
            const vSource = parseVideoSource(v.url);

            return (
              <div
                key={`${idx}-${v.url}`}
                className="grid gap-5 rounded-2xl border border-line bg-surface p-5 md:grid-cols-12"
              >
                {/* Live Video Preview */}
                <div className="md:col-span-5">
                  <div className="flex w-full min-h-[220px] items-center justify-center overflow-hidden rounded-xl border border-[#F4CBD4] bg-[#FCECEF] p-1.5">
                    <div
                      className={`overflow-hidden rounded-lg bg-black/5 transition-all duration-300 shadow-sm ${
                        (v.aspectRatio ?? "9/16") === "9/16"
                          ? "aspect-[9/16] w-auto max-w-full max-h-[440px]"
                          : v.aspectRatio === "1/1"
                            ? "aspect-square w-auto max-w-full max-h-[360px]"
                            : v.aspectRatio === "4/5"
                              ? "aspect-[4/5] w-auto max-w-full max-h-[400px]"
                              : "aspect-video w-full"
                      }`}
                    >
                      {vSource?.type === "drive" ? (
                        <iframe
                          src={vSource.embedUrl}
                          title={v.title || `VDO ${idx + 1}`}
                          className="size-full border-0"
                          allow="autoplay; encrypted-media; fullscreen"
                          allowFullScreen
                        />
                      ) : vSource?.type === "youtube" ? (
                        <iframe
                          src={vSource.embedUrl}
                          title={v.title || `VDO ${idx + 1}`}
                          className="size-full border-0"
                          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      ) : vSource?.type === "direct" ? (
                        <video
                          key={`${v.url}-${v.posterUrl || ""}`}
                          src={vSource.url}
                          poster={v.posterUrl || undefined}
                          controls
                          playsInline
                          preload="metadata"
                          className="size-full object-cover"
                        />
                      ) : (
                        <div className="grid size-full place-items-center p-4 text-center text-xs text-muted">
                          ยังไม่ได้ระบุลิงก์วิดีโอ (วางลิงก์ Google Drive หรือ YouTube ในช่องด้านขวา)
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Aspect Ratio Selector */}
                  <div className="mt-2.5 rounded-xl border border-[#F4CBD4]/80 bg-[#FFF5F7] p-2">
                    <div className="mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1 text-[11px] font-semibold text-[#8D6874]">
                        <span>📐</span> ปรับขนาดให้พอดีคลิป:
                      </span>
                      <span className="text-[10px] text-[#A18C91]">
                        {(v.aspectRatio ?? "9/16") === "9/16"
                          ? "แนวตั้ง (Reels/TikTok)"
                          : v.aspectRatio === "16/9"
                            ? "แนวนอน (16:9)"
                            : "จัตุรัส (1:1)"}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setVideos((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, aspectRatio: "9/16" } : item)),
                          );
                          setDirtyNotice(true);
                        }}
                        className={`chip min-h-7 justify-center px-1 text-[11px] transition-all ${
                          (v.aspectRatio ?? "9/16") === "9/16"
                            ? "border-[#E56285] bg-[#E56285] font-semibold text-white shadow-xs"
                            : "bg-white text-[#66545A] hover:bg-[#FCECEF]"
                        }`}
                      >
                        📱 แนวตั้ง 9:16
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVideos((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, aspectRatio: "16/9" } : item)),
                          );
                          setDirtyNotice(true);
                        }}
                        className={`chip min-h-7 justify-center px-1 text-[11px] transition-all ${
                          v.aspectRatio === "16/9"
                            ? "border-[#E56285] bg-[#E56285] font-semibold text-white shadow-xs"
                            : "bg-white text-[#66545A] hover:bg-[#FCECEF]"
                        }`}
                      >
                        🖥️ แนวนอน 16:9
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setVideos((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, aspectRatio: "1/1" } : item)),
                          );
                          setDirtyNotice(true);
                        }}
                        className={`chip min-h-7 justify-center px-1 text-[11px] transition-all ${
                          v.aspectRatio === "1/1"
                            ? "border-[#E56285] bg-[#E56285] font-semibold text-white shadow-xs"
                            : "bg-white text-[#66545A] hover:bg-[#FCECEF]"
                        }`}
                      >
                        ⬛ จัตุรัส 1:1
                      </button>
                    </div>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2">
                    <label className="chip min-h-8 flex-1 cursor-pointer justify-center text-[11px]">
                      <span>
                        {uploadingPosterIdx === idx
                          ? "กำลังอัปโหลดปก..."
                          : v.posterUrl
                            ? "เปลี่ยนภาพปก"
                            : "+ อัปโหลดภาพปก"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                        disabled={uploadingPosterIdx === idx}
                        onChange={(e) => {
                          void handleUploadPoster(idx, e.target.files?.[0]);
                          e.currentTarget.value = "";
                        }}
                        className="sr-only"
                      />
                    </label>

                    {vSource?.type === "drive" ? (
                      <a
                        href={vSource.rawUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="chip min-h-8 flex-1 justify-center text-[11px] text-[#8D6874] hover:bg-[#FCECEF]"
                      >
                        เปิดดูใน Drive ↗
                      </a>
                    ) : vSource?.type === "youtube" ? (
                      <a
                        href={vSource.rawUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="chip min-h-8 flex-1 justify-center text-[11px] text-[#8D6874] hover:bg-[#FCECEF]"
                      >
                        เปิดดูใน YouTube ↗
                      </a>
                    ) : null}
                  </div>
                </div>

                {/* Metadata & Actions */}
                <div className="flex flex-col justify-between gap-3 md:col-span-7">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="t-label rounded-full border border-[#F4CBD4] bg-[#FCECEF] px-2.5 py-0.5 text-[#66545A]">
                        VDO {String(idx + 1).padStart(2, "0")}
                        {vSource?.type === "drive"
                          ? " · Google Drive"
                          : vSource?.type === "youtube"
                            ? " · YouTube"
                            : vSource?.type === "direct"
                              ? " · ลิงก์คลิป"
                              : ""}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => moveItem(idx, -1)}
                          disabled={idx === 0}
                          aria-label="เลื่อนขึ้น"
                          className="chip min-h-7 px-2.5 text-xs disabled:opacity-35"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveItem(idx, 1)}
                          disabled={idx === videos.length - 1}
                          aria-label="เลื่อนลง"
                          className="chip min-h-7 px-2.5 text-xs disabled:opacity-35"
                        >
                          ↓
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setVideos((prev) => prev.filter((_, i) => i !== idx));
                            setDirtyNotice(true);
                          }}
                          className="chip min-h-7 border-[#E8BDC7] px-2.5 text-xs text-[#9C5266] hover:bg-[#FCECEF]"
                        >
                          ลบคลิป
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="t-label mb-1 block text-muted">หัวข้อคลิป *</label>
                      <input
                        type="text"
                        value={v.title}
                        onChange={(e) => {
                          setVideos((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item)),
                          );
                          setDirtyNotice(true);
                        }}
                        placeholder="เช่น ตัวอย่างตัดต่อ Reels / รีวิวกลุ่มแอปพรีเมียม"
                        className="field"
                      />
                    </div>

                    <div>
                      <label className="t-label mb-1 block text-muted">คำอธิบายสั้นๆ</label>
                      <input
                        type="text"
                        value={v.caption}
                        onChange={(e) => {
                          setVideos((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, caption: e.target.value } : item)),
                          );
                          setDirtyNotice(true);
                        }}
                        placeholder="เช่น ผลงานจากทางร้าน · เกรดสีและซับไตเติล"
                        className="field"
                      />
                    </div>

                    <div>
                      <label className="t-label mb-1 block text-muted">
                        ลิงก์คลิปวิดีโอ (Google Drive / YouTube / ลิงก์คลิป) *
                      </label>
                      <input
                        type="text"
                        value={v.url}
                        onChange={(e) => {
                          setVideos((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, url: e.target.value } : item)),
                          );
                          setDirtyNotice(true);
                        }}
                        placeholder="เช่น https://drive.google.com/file/d/... หรือ https://youtu.be/..."
                        className="field text-xs"
                      />
                    </div>

                    {v.posterUrl ? (
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paper px-3 py-2 text-xs">
                        <span className="truncate text-muted">ภาพปก: {v.posterUrl}</span>
                        <button
                          type="button"
                          onClick={() => {
                            setVideos((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, posterUrl: undefined } : item)),
                            );
                            setDirtyNotice(true);
                          }}
                          className="shrink-0 text-[#9C5266] hover:underline"
                        >
                          ลบปก
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
        <p className="text-xs text-muted">
          แสดงผลบนหน้าแรก: <strong className="t-num text-ink">{validVideos.length}</strong> คลิป
        </p>
        <SubmitButton label="บันทึกตัวอย่าง VDO หน้าแรก" />
      </div>
    </form>
  );
}
