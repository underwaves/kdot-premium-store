"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { parseVideoSource } from "@/lib/video";

export type LightboxImage = {
  url: string;
  alt: string;
  width?: number | null;
  height?: number | null;
};

export type LightboxAction = {
  label: string;
  href: string;
  external?: boolean;
  variant?: "primary" | "secondary";
  icon?: "drive" | "arrow";
};

export type LightboxItem = {
  title: string;
  subtitle?: string;
  description?: string;
  meta?: string;
  details?: string[];
  badge?: string;
  videoUrl?: string | null;
  images: LightboxImage[];
  actions?: LightboxAction[];
};

export function Lightbox({
  item,
  index,
  onIndexChange,
  onClose,
}: {
  item: LightboxItem | null;
  index: number;
  onIndexChange: (next: number) => void;
  onClose: () => void;
}) {
  const total = item?.images.length ?? 0;
  const activeIdx = total ? Math.max(0, Math.min(index, total - 1)) : 0;
  const current = item?.images[activeIdx];
  const videoSource = item?.videoUrl ? parseVideoSource(item.videoUrl) : null;
  const [viewMode, setViewMode] = useState<"video" | "image">(videoSource ? "video" : "image");
  const [videoRatio, setVideoRatio] = useState<"9/16" | "16/9">("9/16");
  const [portalRoot, setPortalRoot] = useState<HTMLElement | null>(null);

  useEffect(() => {
    setPortalRoot(document.body);
  }, []);

  useEffect(() => {
    if (item?.videoUrl) {
      setViewMode("video");
    } else {
      setViewMode("image");
    }
  }, [item]);

  useEffect(() => {
    if (!item) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (viewMode === "image" && total > 1) {
        if (e.key === "ArrowRight") onIndexChange((activeIdx + 1) % total);
        if (e.key === "ArrowLeft") onIndexChange((activeIdx - 1 + total) % total);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [item, activeIdx, total, onClose, onIndexChange, viewMode]);

  if (!item || !portalRoot) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.title}
      className="fixed inset-0 z-[90] flex items-start justify-center overflow-y-auto overscroll-contain bg-[#66545A]/45 px-3 py-3 backdrop-blur-md sm:px-6 sm:py-6"
      style={{ animation: "fade .2s ease-out both", WebkitOverflowScrolling: "touch", touchAction: "pan-y" }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative flex w-full max-w-6xl flex-col overflow-visible rounded-2xl border border-[#F4CBD4] bg-[#FFFAFA] text-[#66545A] shadow-[0_24px_64px_-20px_rgba(102,84,90,0.35)] lg:max-h-[92dvh] lg:overflow-hidden lg:grid lg:grid-cols-12"
        style={{ animation: "scale-in .35s var(--ease-out-expo) both" }}
      >
        {/* Top bar (mobile close + counter) */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-[#F8DDE3] bg-white/95 px-4 py-3 backdrop-blur-sm lg:hidden">
          <span className="t-label text-[#A18C91]">
            {viewMode === "video"
              ? "▶ คลิปวิดีโอตัวอย่าง"
              : total > 1
                ? `ภาพ ${activeIdx + 1} / ${total}`
                : item.badge || "Preview"}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างแสดงภาพ"
            className="grid size-10 place-items-center rounded-full border border-[#F4CBD4] bg-white text-[#66545A] hover:bg-[#FCECEF]"
          >
            ✕
          </button>
        </div>

        {/* Media stage */}
        <div className="relative flex h-[46dvh] min-h-[260px] max-h-[460px] flex-none items-center justify-center bg-[#FCECEF]/80 p-2 sm:p-6 lg:col-span-8 lg:h-auto lg:min-h-[72vh] lg:max-h-none">
          {/* Mode Switcher if both video and images exist */}
          {videoSource && total > 0 ? (
            <div className="absolute top-3 left-3 z-20 flex items-center gap-1 rounded-full border border-[#F4CBD4] bg-white/95 p-1 shadow-sm backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setViewMode("video")}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                  viewMode === "video"
                    ? "bg-[#E56285] text-white shadow-xs"
                    : "text-[#66545A] hover:bg-[#FCECEF]"
                }`}
              >
                <span>▶</span> วิดีโอ
              </button>
              <button
                type="button"
                onClick={() => setViewMode("image")}
                className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold transition-all ${
                  viewMode === "image"
                    ? "bg-[#E56285] text-white shadow-xs"
                    : "text-[#66545A] hover:bg-[#FCECEF]"
                }`}
              >
                <span>📷</span> ภาพ ({total})
              </button>
            </div>
          ) : null}

          {/* Aspect Ratio Switcher when viewing video */}
          {viewMode === "video" && videoSource && (videoSource.type === "drive" || videoSource.type === "youtube") ? (
            <div className="absolute top-3 right-3 z-20 flex items-center gap-1 rounded-full border border-[#F4CBD4] bg-white/95 p-1 shadow-sm backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setVideoRatio("9/16")}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  videoRatio === "9/16"
                    ? "bg-[#E56285] text-white shadow-xs"
                    : "text-[#66545A] hover:bg-[#FCECEF]"
                }`}
              >
                📱 แนวตั้ง 9:16
              </button>
              <button
                type="button"
                onClick={() => setVideoRatio("16/9")}
                className={`rounded-full px-2.5 py-1 text-[11px] font-semibold transition-all ${
                  videoRatio === "16/9"
                    ? "bg-[#E56285] text-white shadow-xs"
                    : "text-[#66545A] hover:bg-[#FCECEF]"
                }`}
              >
                🖥️ แนวนอน 16:9
              </button>
            </div>
          ) : null}

          {/* Render Video or Image */}
          {viewMode === "video" && videoSource ? (
            <div className="relative size-full flex items-center justify-center p-1 sm:p-2">
              {videoSource.type === "drive" ? (
                <iframe
                  src={videoSource.embedUrl}
                  title={item.title}
                  allow="autoplay; encrypted-media; fullscreen"
                  allowFullScreen
                  className={`${
                    videoRatio === "9/16"
                      ? "h-full aspect-[9/16] max-h-[76dvh] max-w-full"
                      : "w-full aspect-video max-h-[76dvh] max-w-full"
                  } rounded-xl border border-[#F4CBD4]/70 bg-black/5 shadow-[0_12px_36px_-18px_rgba(102,84,90,0.28)] transition-all duration-300`}
                />
              ) : videoSource.type === "youtube" ? (
                <iframe
                  src={videoSource.embedUrl}
                  title={item.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className={`${
                    videoRatio === "9/16"
                      ? "h-full aspect-[9/16] max-h-[76dvh] max-w-full"
                      : "w-full aspect-video max-h-[76dvh] max-w-full"
                  } rounded-xl border border-[#F4CBD4]/70 bg-black/5 shadow-[0_12px_36px_-18px_rgba(102,84,90,0.28)] transition-all duration-300`}
                />
              ) : videoSource.type === "direct" ? (
                <video
                  src={videoSource.url}
                  controls
                  playsInline
                  className="max-h-full w-auto max-w-full rounded-xl border border-[#F4CBD4]/70 object-contain shadow-[0_12px_36px_-18px_rgba(102,84,90,0.28)] lg:max-h-[76dvh]"
                />
              ) : videoSource.type === "drive-folder" ? (
                <div className="flex flex-col items-center justify-center text-center p-6 bg-white/95 rounded-2xl border border-[#F4CBD4] shadow-sm max-w-sm mx-auto">
                  <div className="size-14 rounded-2xl bg-[#FFF5F7] border border-[#F4CBD4] flex items-center justify-center mb-3">
                    <svg viewBox="0 0 24 24" className="h-7 w-7" aria-hidden="true">
                      <path fill="#E56285" d="M7.71 3.5L1.15 15l3.43 5.95L11.13 9.45 7.71 3.5zm8.58 0H8.86l6.56 11.35h7.43L16.29 3.5zm-1.15 12.5H7.29l-3.43 5.95h15.28l3.43-5.95h-7.43z" />
                    </svg>
                  </div>
                  <h4 className="font-semibold text-base text-[#66545A]">โฟลเดอร์ Google Drive</h4>
                  <p className="text-xs text-[#A18C91] mt-1 mb-4">เปิดดูไฟล์ผลงานทั้งหมดในไดรฟ์</p>
                  <a
                    href={videoSource.rawUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-primary text-xs px-5 py-2.5"
                  >
                    เปิด Google Drive ↗
                  </a>
                </div>
              ) : null}
            </div>
          ) : current ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={current.url}
              alt={current.alt || item.title}
              className="max-h-full w-auto max-w-full rounded-xl border border-[#F4CBD4]/70 object-contain shadow-[0_12px_36px_-18px_rgba(102,84,90,0.28)] lg:max-h-[76dvh]"
            />
          ) : (
            <div className="grid aspect-[16/10] w-full max-w-md place-items-center rounded-2xl border border-dashed border-[#F4CBD4] bg-[#FFFAFA] p-6 text-center">
              <span className="t-label text-[#A18C91]">ยังไม่มีภาพตัวอย่าง</span>
            </div>
          )}

          {viewMode === "image" && total > 1 ? (
            <>
              <button
                type="button"
                onClick={() => onIndexChange((activeIdx - 1 + total) % total)}
                aria-label="ภาพก่อนหน้า"
                className="absolute left-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-[#F4CBD4] bg-white/95 text-[#66545A] shadow-sm transition-all hover:scale-105 hover:bg-[#FCECEF]"
              >
                ←
              </button>
              <button
                type="button"
                onClick={() => onIndexChange((activeIdx + 1) % total)}
                aria-label="ภาพถัดไป"
                className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full border border-[#F4CBD4] bg-white/95 text-[#66545A] shadow-sm transition-all hover:scale-105 hover:bg-[#FCECEF]"
              >
                →
              </button>
            </>
          ) : null}
        </div>

        {/* Details panel */}
        <aside className="flex flex-col justify-between border-t border-[#F8DDE3] bg-white p-4 sm:p-7 lg:col-span-4 lg:max-h-[92dvh] lg:overflow-y-auto lg:border-t-0 lg:border-l">
          <div>
            <div className="hidden items-center justify-between gap-3 border-b border-[#F8DDE3] pb-4 lg:flex">
              <span className="t-label text-[#A18C91]">{item.badge || "Showcase Detail"}</span>
              <button
                type="button"
                onClick={onClose}
                aria-label="ปิดหน้าต่างแสดงภาพ"
                className="grid size-10 place-items-center rounded-full border border-[#F4CBD4] bg-[#FFFAFA] text-[#66545A] transition-colors hover:bg-[#FCECEF]"
              >
                ✕
              </button>
            </div>

            <div className="lg:mt-6">
              {item.subtitle ? <p className="t-label text-[#A18C91]">{item.subtitle}</p> : null}
              <h2 className="t-headline mt-2 text-2xl text-[#66545A] sm:text-3xl">{item.title}</h2>
              {item.description ? <p className="prose-shop mt-4 text-sm text-[#66545A]/85 sm:text-base">{item.description}</p> : null}
              {item.details && item.details.length > 0 ? (
                <ul className="mt-4 space-y-2 border-t border-[#F8DDE3] pt-4 text-sm text-[#66545A]">
                  {item.details.map((d, di) => (
                    <li key={di} className="flex items-start gap-2.5">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-[#F4CBD4]" />
                      <span>{d}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
              {item.meta ? (
                <div className="mt-5 border-t border-[#F8DDE3] pt-4">
                  <p className="t-label text-[#A18C91]">รายละเอียด / เครื่องมือ</p>
                  <p className="mt-1.5 text-sm font-medium text-[#66545A]">{item.meta}</p>
                </div>
              ) : null}
            </div>
          </div>

          <div className="mt-6 space-y-4">
            {item.actions && item.actions.length > 0 ? (
              <div className="space-y-2.5 border-t border-[#F8DDE3] pt-4">
                {item.actions.map((act, ai) => {
                  const isPrimary = act.variant !== "secondary";
                  const cls = isPrimary
                    ? "flex w-full items-center justify-between gap-3 rounded-full bg-[#F8DDE3] px-5 py-3 text-sm font-semibold text-[#66545A] shadow-[0_8px_20px_-10px_rgba(244,203,212,0.9)] transition hover:bg-[#F4CBD4]"
                    : "flex w-full items-center justify-between gap-3 rounded-full border border-[#F4CBD4] bg-[#FFFAFA] px-5 py-2.5 text-xs font-medium text-[#66545A] transition hover:bg-[#FCECEF]";
                  const content = (
                    <>
                      <span className="flex items-center gap-2.5">
                        {act.icon === "drive" ? (
                          <svg viewBox="0 0 24 24" className="h-4 w-4 shrink-0" aria-hidden="true">
                            <path fill="#8D6874" d="M7.71 3.5L1.15 15l3.43 5.95L11.13 9.45 7.71 3.5zm8.58 0H8.86l6.56 11.35h7.43L16.29 3.5zm-1.15 12.5H7.29l-3.43 5.95h15.28l3.43-5.95h-7.43z" />
                          </svg>
                        ) : null}
                        <span>{act.label}</span>
                      </span>
                      <span aria-hidden="true">{act.external ? "↗" : "→"}</span>
                    </>
                  );
                  return act.external ? (
                    <a key={ai} href={act.href} target="_blank" rel="noopener noreferrer" className={cls}>
                      {content}
                    </a>
                  ) : (
                    <a key={ai} href={act.href} className={cls}>
                      {content}
                    </a>
                  );
                })}
              </div>
            ) : null}

            {total > 1 || videoSource ? (
              <div className="border-t border-[#F8DDE3] pt-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="t-label text-[#A18C91]">สื่อและภาพในชุดนี้</span>
                  <span className="t-num text-xs text-[#A18C91]">
                    {viewMode === "video" ? "วิดีโอ" : `${activeIdx + 1} / ${total}`}
                  </span>
                </div>
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {videoSource ? (
                    <button
                      type="button"
                      onClick={() => setViewMode("video")}
                      aria-label="ดูคลิปวิดีโอ"
                      className={`relative flex size-14 shrink-0 flex-col items-center justify-center rounded-xl border-2 transition-all ${
                        viewMode === "video"
                          ? "border-[#E56285] bg-[#FFF0F3] text-[#E56285] ring-2 ring-[#FCECEF] scale-[1.03]"
                          : "border-[#F4CBD4] bg-white text-[#66545A] opacity-70 hover:opacity-100"
                      }`}
                    >
                      <span className="text-sm">▶</span>
                      <span className="text-[0.6rem] font-medium">วิดีโอ</span>
                    </button>
                  ) : null}
                  {item.images.map((img, i) => (
                    <button
                      key={`${img.url}-${i}`}
                      type="button"
                      onClick={() => {
                        setViewMode("image");
                        onIndexChange(i);
                      }}
                      aria-label={`ดูภาพที่ ${i + 1}`}
                      aria-current={viewMode === "image" && i === activeIdx ? "true" : undefined}
                      className={`relative size-14 shrink-0 overflow-hidden rounded-xl border-2 transition-all ${
                        viewMode === "image" && i === activeIdx
                          ? "border-[#F4CBD4] ring-2 ring-[#FCECEF] scale-[1.03]"
                          : "border-transparent opacity-60 hover:opacity-100"
                      }`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={img.url} alt="" className="size-full object-cover" />
                    </button>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </aside>
      </div>
    </div>,
    portalRoot,
  );
}
