"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { prepareImageForUpload } from "@/lib/client-image";
import { scanQrFromImageFile, type ClientQrScanResult } from "@/lib/client-qr";
import type { PublicOrderSummary } from "@/lib/public-order";
import { formatPrice, ORDER_STATUS, SLIP_STATUS, SLIP_VERIFY_STATUS } from "@/lib/site";

export type { PublicOrderSummary };

export const LAST_ORDER_STORAGE_KEY = "makiyano_last_order_code";

function verifyToneClasses(status: PublicOrderSummary["slipVerifyStatus"]) {
  const tone = SLIP_VERIFY_STATUS[status]?.tone ?? "neutral";
  if (tone === "verified") return "border-emerald-200 bg-emerald-50 text-emerald-800";
  if (tone === "valid") return "border-sky-200 bg-sky-50 text-sky-800";
  if (tone === "warn") return "border-amber-200 bg-amber-50 text-amber-800";
  if (tone === "danger") return "border-red-200 bg-red-50 text-red-700";
  return "border-[#F4CBD4] bg-white text-[#8D6874]";
}

export function SlipUploaderBox({
  initialOrderCode,
  compact = false,
}: {
  initialOrderCode?: string;
  compact?: boolean;
}) {
  const [codeInput, setCodeInput] = useState(initialOrderCode ?? "");
  const [customerName, setCustomerName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [showSearchBox, setShowSearchBox] = useState(false);
  const [order, setOrder] = useState<PublicOrderSummary | null>(null);
  const [loadingOrder, setLoadingOrder] = useState(false);
  const [scanningQr, setScanningQr] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [amountInput, setAmountInput] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [clientQr, setClientQr] = useState<ClientQrScanResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchOrder = useCallback(async (rawCode: string, quietNotFound = false) => {
    const clean = rawCode.replace(/^#/, "").trim().toUpperCase();
    if (!clean) {
      setFeedback({ type: "err", text: "กรุณากรอกรหัสออเดอร์ (เช่น MK-261112-XXXX)" });
      return;
    }
    setLoadingOrder(true);
    setFeedback(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(clean)}`);
      const data = (await res.json()) as { order?: PublicOrderSummary; error?: string };
      if (!res.ok || !data.order) {
        setOrder(null);
        if (!quietNotFound) {
          setFeedback({ type: "err", text: data.error || "ไม่พบรหัสออเดอร์นี้" });
        }
      } else {
        setOrder(data.order);
        setAmountInput(String(data.order.slipAmount ?? data.order.totalPrice));
        try {
          window.localStorage.setItem(LAST_ORDER_STORAGE_KEY, data.order.orderCode);
        } catch {
          /* ignore */
        }
      }
    } catch {
      if (!quietNotFound) {
        setFeedback({ type: "err", text: "ไม่สามารถดึงข้อมูลออเดอร์ได้ กรุณาลองใหม่" });
      }
    } finally {
      setLoadingOrder(false);
    }
  }, []);

  useEffect(() => {
    if (initialOrderCode) {
      setCodeInput(initialOrderCode);
      void fetchOrder(initialOrderCode);
      return;
    }
    try {
      const urlCode = new URLSearchParams(window.location.search).get("code");
      const saved = urlCode || window.localStorage.getItem(LAST_ORDER_STORAGE_KEY) || "";
      if (saved) {
        setCodeInput(saved);
        void fetchOrder(saved, true);
      }
    } catch {
      /* ignore */
    }
  }, [initialOrderCode, fetchOrder]);

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(selectedFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const handleFilePick = async (file: File | null) => {
    setSelectedFile(file);
    setClientQr(null);
    setFeedback(null);
    if (!file) return;

    setScanningQr(true);
    try {
      const result = await scanQrFromImageFile(file);
      setClientQr(result);
    } finally {
      setScanningQr(false);
    }
  };

  const handleUploadSlip = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetCode = (order?.orderCode || codeInput).replace(/^#/, "").trim().toUpperCase() || "DIRECT";
    if (!selectedFile) {
      setFeedback({ type: "err", text: "กรุณาเลือกรูปสลิปโอนเงิน" });
      return;
    }

    setUploading(true);
    setFeedback(null);
    try {
      const fileToUpload = await prepareImageForUpload(selectedFile, { maxDimension: 2048, quality: 0.9 });
      const fd = new FormData();
      fd.append("file", fileToUpload);
      if (amountInput.trim()) fd.append("slipAmount", amountInput.trim());
      if (clientQr?.raw) fd.append("qrRaw", clientQr.raw);
      if (customerName.trim()) fd.append("customerName", customerName.trim());
      if (contactInfo.trim()) fd.append("contactInfo", contactInfo.trim());

      const res = await fetch(`/api/orders/${encodeURIComponent(targetCode)}/slip`, {
        method: "POST",
        body: fd,
      });

      let data: { order?: PublicOrderSummary; error?: string } = {};
      const ct = (res.headers.get("content-type") || "").toLowerCase();
      if (ct.includes("application/json")) {
        try {
          data = await res.json();
        } catch {
          data = { error: "ไม่สามารถแปลงข้อมูลผลการตรวจสลิปได้" };
        }
      } else {
        data = {
          error:
            res.status === 413
              ? "ไฟล์รูปสลิปใหญ่เกินไป (สูงสุด 16 MB)"
              : `เกิดข้อผิดพลาดในการส่งสลิป (${res.status})`,
        };
      }

      if (!res.ok || !data.order) {
        setFeedback({ type: "err", text: data.error || "ตรวจพบปัญหาในการส่งสลิป" });
      } else {
        setOrder(data.order);
        setCodeInput(data.order.orderCode);
        setSelectedFile(null);
        setClientQr(null);
        if (fileRef.current) fileRef.current.value = "";

        const okMsg =
          data.order.slipStatus === "approved"
            ? "ตรวจสลิปผ่าน & อนุมัติอัตโนมัติแล้ว ✓ ขอบคุณมากนะคะ"
            : data.order.slipVerifyStatus === "qr_valid"
              ? "สลิปผ่านตรวจ QR ธนาคาร ✓ แจ้งเตือนแอดมินแล้ว รอสักครู่นะคะ"
              : "ส่งสลิปเข้าระบบแล้ว ✓ แจ้งเตือนแอดมินให้ตรวจสอบเรียบร้อย";
        setFeedback({ type: "ok", text: okMsg });
      }
    } catch {
      setFeedback({ type: "err", text: "อัปโหลดสลิปไม่สำเร็จ กรุณาลองใหม่หรือส่งทางแชต" });
    } finally {
      setUploading(false);
    }
  };

  const slipMeta = order ? SLIP_STATUS[order.slipStatus] : null;
  const verifyMeta = order ? SLIP_VERIFY_STATUS[order.slipVerifyStatus] : null;
  const orderMeta = order ? ORDER_STATUS[order.status] : null;

  return (
    <section
      id="upload-slip"
      className={
        compact
          ? "rounded-2xl border border-[#D99CAC] bg-white p-3.5 text-xs text-[#66545A]"
          : "rounded-2xl border border-[#F4CBD4] bg-white p-4 text-xs text-[#66545A] shadow-[0_8px_24px_-18px_rgba(161,140,145,0.4)]"
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-[#66545A]">แนบสลิปโอนเงิน &amp; ตรวจสลิปอัตโนมัติ</p>
          <p className="text-[11px] text-[#A18C91]">ระบบจะตรวจ QR ธนาคารและเช็กสลิปอัตโนมัติให้ทันที</p>
        </div>
        {order ? (
          <button
            type="button"
            disabled={loadingOrder}
            onClick={() => void fetchOrder(order.orderCode)}
            className="rounded-full border border-[#F4CBD4] bg-[#FFFAFA] px-2.5 py-1 text-[11px] font-medium text-[#8D6874] hover:bg-[#FCECEF]"
          >
            {loadingOrder ? "กำลังเช็ก..." : "↻ รีเฟรชสถานะ"}
          </button>
        ) : null}
      </div>

      {/* Case 1: Order found / loaded */}
      {order ? (
        <div className="mt-3 space-y-3 rounded-xl border border-[#F8DDE3] bg-[#FFFAFA] p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="t-num rounded-full border border-[#F4CBD4] bg-white px-2.5 py-0.5 text-[11px] font-bold">
              #{order.orderCode}
            </span>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                order.slipStatus === "approved"
                  ? "bg-emerald-50 text-emerald-700"
                  : order.slipStatus === "rejected"
                    ? "bg-red-50 text-red-700"
                    : order.slipStatus === "pending_review"
                      ? "bg-[#FCECEF] text-[#8D4B5A]"
                      : "bg-white text-[#A18C91]"
              }`}
            >
              {slipMeta?.label}
            </span>
          </div>

          <div className="text-[11px] text-[#66545A]/90">
            <p className="font-semibold">
              {order.productName} ({order.planLabel} × {order.quantity}) ·{" "}
              <span className="t-num font-bold">{formatPrice(order.totalPrice)}</span>
            </p>
            <p className="mt-0.5 text-[#A18C91]">สถานะออเดอร์: {orderMeta?.label ?? order.status}</p>
          </div>

          {/* Status info box */}
          {order.hasSlip && order.slipVerifyStatus === "qr_valid" ? (
            <div className={`rounded-xl border px-3 py-2 text-[11px] ${verifyToneClasses(order.slipVerifyStatus)}`}>
              <p className="font-bold">ผลตรวจสลิปอัตโนมัติ: {verifyMeta?.label ?? "สลิปผ่านการตรวจ QR ธนาคาร ✓"}</p>
              <p className="mt-0.5 opacity-90">ตรวจสอบความถูกต้องของสลิปเรียบร้อย รอแอดมินส่งมอบแอป</p>
            </div>
          ) : null}

          {order.slipStatus === "rejected" && order.slipReviewNote ? (
            <div className="rounded-xl border border-red-200 bg-red-50/70 px-3 py-2 text-[11px] text-red-700">
              <strong>เหตุผลจากแอดมิน:</strong> {order.slipReviewNote} — กรุณาอัปโหลดสลิปใหม่อีกครั้งนะคะ
            </div>
          ) : null}

          {order.slipStatus === "approved" && order.slipReviewNote ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-[11px] text-emerald-800">
              <strong>ผลการอนุมัติ:</strong> {order.slipReviewNote}
            </div>
          ) : null}

          {order.hasSlip ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-[#F4CBD4] bg-white p-2.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#FCECEF] text-base text-[#8D6874]">
                ✓
              </span>
              <div className="text-[11px] text-[#A18C91]">
                <p className="font-semibold text-[#66545A]">แนบสลิปเรียบร้อยแล้ว</p>
                {typeof order.slipAmount === "number" ? (
                  <p className="t-num">ยอดที่แจ้งโอน: {formatPrice(order.slipAmount)}</p>
                ) : null}
              </div>
            </div>
          ) : null}

          {order.slipStatus !== "approved" && order.status !== "cancelled" ? (
            <form onSubmit={handleUploadSlip} className="space-y-2 border-t border-[#F8DDE3] pt-2.5">
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#8D6874]">
                    {order.hasSlip ? "เปลี่ยนรูปสลิปใหม่" : "เลือกรูปสลิป *"}
                  </label>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                    onChange={(e) => void handleFilePick(e.target.files?.[0] ?? null)}
                    className="block w-full text-[11px] file:mr-2 file:cursor-pointer file:rounded-full file:border file:border-[#F4CBD4] file:bg-white file:px-2.5 file:py-1 file:text-[11px] file:font-semibold file:text-[#66545A] hover:file:bg-[#FCECEF]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-[#8D6874]">ยอดที่โอน (บาท)</label>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    value={amountInput}
                    onChange={(e) => setAmountInput(e.target.value)}
                    placeholder={String(order.totalPrice)}
                    className="field !min-h-8 t-num px-2.5 text-xs"
                  />
                </div>
              </div>

              {scanningQr ? (
                <p className="rounded-xl border border-[#F4CBD4] bg-white px-2.5 py-1.5 text-[11px] text-[#8D6874]">
                  กำลังสแกน QR Code บนรูปสลิป...
                </p>
              ) : clientQr ? (
                clientQr.parsed?.isBankSlipQr ? (
                  <p className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-2.5 py-1.5 text-[11px] text-emerald-800">
                    ✓ {clientQr.parsed.reason}
                  </p>
                ) : clientQr.parsed?.isPaymentRequestQr ? (
                  <p className="rounded-xl border border-red-200 bg-red-50/70 px-2.5 py-1.5 text-[11px] text-red-700">
                    ⚠ {clientQr.parsed.reason}
                  </p>
                ) : clientQr.raw ? (
                  <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-800">
                    ⚠ {clientQr.parsed?.reason || "QR บนรูปไม่ใช่รูปแบบสลิปธนาคารไทย"}
                  </p>
                ) : (
                  <p className="rounded-xl border border-amber-200 bg-amber-50/70 px-2.5 py-1.5 text-[11px] text-amber-800">
                    ⚠ ไม่พบ QR บนรูปสลิปเบื้องต้น (ส่งให้ระบบและแอดมินช่วยตรวจซ้ำได้)
                  </p>
                )
              ) : null}

              {previewUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl}
                  alt="ตัวอย่างสลิปที่เลือก"
                  className="max-h-36 rounded-xl border border-[#F4CBD4] object-contain"
                />
              ) : null}

              <button
                type="submit"
                disabled={uploading || scanningQr || !selectedFile}
                className="btn btn-primary w-full justify-center !py-2 text-xs disabled:opacity-50"
              >
                {uploading ? "กำลังตรวจ & ส่งสลิป..." : order.hasSlip ? "ตรวจ & อัปโหลดสลิปใหม่" : "ส่งสลิป & ตรวจสลิป"}
              </button>
            </form>
          ) : null}
        </div>
      ) : (
        /* Case 2: Direct Slip Upload Form (always visible) */
        <form onSubmit={handleUploadSlip} className="mt-3 space-y-3">
          {/* Prominent Image Selection Zone */}
          <div
            onClick={() => fileRef.current?.click()}
            className="group relative flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#F4CBD4] bg-[#FFF5F7] p-5 text-center transition hover:border-[#D99CAC] hover:bg-[#FCECEF]"
          >
            {previewUrl ? (
              <div className="relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewUrl}
                  alt="ตัวอย่างสลิปที่เลือก"
                  className="max-h-48 rounded-xl object-contain shadow-sm"
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedFile(null);
                    setClientQr(null);
                    if (fileRef.current) fileRef.current.value = "";
                  }}
                  className="absolute -right-2 -top-2 flex size-6 items-center justify-center rounded-full bg-[#66545A] text-xs font-bold text-white shadow-md hover:bg-[#8D4B5A]"
                  title="ลบรูป"
                >
                  ✕
                </button>
                <p className="mt-2 text-[11px] font-semibold text-[#8D6874] underline">
                  แตะที่รูปเพื่อเลือกภาพสลิปใหม่
                </p>
              </div>
            ) : (
              <>
                <div className="flex size-12 items-center justify-center rounded-full bg-white text-[#D9889B] shadow-sm transition group-hover:scale-105">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-6">
                    <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                    <circle cx="9" cy="9" r="2" />
                    <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                  </svg>
                </div>
                <p className="mt-2.5 text-xs font-bold text-[#66545A]">
                  + กดเพื่อเลือกรูปภาพสลิปโอนเงิน
                </p>
                <p className="mt-0.5 text-[11px] text-[#A18C91]">
                  หรือลากไฟล์ภาพสลิปมาวางที่นี่ (JPG, PNG, WebP)
                </p>
              </>
            )}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              onChange={(e) => void handleFilePick(e.target.files?.[0] ?? null)}
              className="hidden"
            />
          </div>

          {/* QR Scan Status */}
          {scanningQr ? (
            <p className="rounded-xl border border-[#F4CBD4] bg-white px-3 py-2 text-center text-[11px] text-[#8D6874]">
              กำลังตรวจหา QR Code บนรูปสลิป...
            </p>
          ) : clientQr ? (
            clientQr.parsed?.isBankSlipQr ? (
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-[11px] font-medium text-emerald-800">
                ✓ {clientQr.parsed.reason}
              </p>
            ) : clientQr.parsed?.isPaymentRequestQr ? (
              <p className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] font-medium text-red-700">
                ⚠ {clientQr.parsed.reason}
              </p>
            ) : clientQr.raw ? (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                ⚠ {clientQr.parsed?.reason || "QR บนรูปไม่ใช่รูปแบบสลิปธนาคารไทย"}
              </p>
            ) : (
              <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                ℹ ไม่พบ QR บนรูปสลิปเบื้องต้น (ระบบจะส่งให้ธนาคารและแอดมินช่วยตรวจให้อัตโนมัติค่ะ)
              </p>
            )
          ) : null}

          {/* Optional Form Input */}
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#8D6874]">
              ชื่อของคุณ หรือ LINE ID (ไม่บังคับ)
            </label>
            <input
              type="text"
              maxLength={80}
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="เช่น คุณมิ้นท์, @line"
              className="field !min-h-9 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={uploading || scanningQr || !selectedFile}
            className="btn btn-primary w-full justify-center !py-2.5 text-xs font-semibold shadow-[0_6px_16px_-8px_rgba(244,203,212,0.9)] disabled:opacity-50"
          >
            {uploading ? "กำลังส่งและตรวจสอบสลิป..." : "แนบสลิป & ส่งตรวจอัตโนมัติ"}
          </button>

          {/* Search Previous Order Toggle */}
          {!initialOrderCode ? (
            <div className="pt-1 text-center">
              <button
                type="button"
                onClick={() => setShowSearchBox(!showSearchBox)}
                className="text-[11px] font-medium text-[#8D6874] underline hover:text-[#66545A]"
              >
                {showSearchBox ? "▲ ซ่อนช่องค้นหาออเดอร์" : "🔍 มีรหัสออเดอร์เดิม? คลิกเพื่อค้นหาสถานะ"}
              </button>

              {showSearchBox ? (
                <div className="mt-2 flex gap-2">
                  <input
                    value={codeInput}
                    onChange={(e) => setCodeInput(e.target.value.toUpperCase())}
                    placeholder="กรอกรหัสออเดอร์ เช่น MK-261112-XXXX"
                    className="field !min-h-9 flex-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={loadingOrder}
                    onClick={() => void fetchOrder(codeInput)}
                    className="shrink-0 rounded-full border border-[#F4CBD4] bg-[#FCECEF] px-3.5 py-1.5 text-xs font-semibold text-[#66545A] hover:bg-[#F8DDE3]"
                  >
                    {loadingOrder ? "ค้นหา..." : "ค้นหา"}
                  </button>
                </div>
              ) : null}
            </div>
          ) : null}
        </form>
      )}

      {feedback ? (
        <p
          className={`mt-2.5 rounded-xl border px-3 py-2 text-[11px] ${
            feedback.type === "ok"
              ? "border-emerald-200 bg-emerald-50/70 text-emerald-800"
              : "border-red-200 bg-red-50/70 text-red-700"
          }`}
        >
          {feedback.text}
        </p>
      ) : null}
    </section>
  );
}
