import "server-only";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import type { AppOrder, LineNotifyConfig } from "@/db/schema";
import { getServerLineConfig } from "./data";
import { formatPrice } from "./site";

export const DEFAULT_LINE_CONFIG: LineNotifyConfig = {
  enabled: false,
  channelAccessToken: "",
  targetId: "",
  useBroadcast: true,
  notifyOnNewOrder: true,
  notifyOnSlipUpload: true,
  slipApprovedTemplate: "",
  slipPendingTemplate: "",
  newOrderTemplate: "",
};

export function renderTemplate(template: string, vars: Record<string, string | number>): string {
  let result = template;
  for (const [key, val] of Object.entries(vars)) {
    result = result.replaceAll(new RegExp(`\\{${key}\\}`, "gi"), String(val));
  }
  return result;
}

export type LineMessagePayload =
  | { type: "text"; text: string }
  | { type: "image"; originalContentUrl: string; previewImageUrl: string };

export async function resolveEffectiveLineConfig(): Promise<LineNotifyConfig> {
  const stored = await getServerLineConfig();
  let envToken = process.env.LINE_CHANNEL_ACCESS_TOKEN || "";
  let envTarget = process.env.LINE_TARGET_ID || "";
  try {
    const { env } = await getCloudflareContext({ async: true });
    const cfEnv = env as unknown as Record<string, string | undefined>;
    if (!envToken && cfEnv.LINE_CHANNEL_ACCESS_TOKEN) envToken = cfEnv.LINE_CHANNEL_ACCESS_TOKEN;
    if (!envTarget && cfEnv.LINE_TARGET_ID) envTarget = cfEnv.LINE_TARGET_ID;
  } catch {
    /* local non-worker context */
  }

  return {
    enabled: stored?.enabled ?? Boolean(envToken),
    channelAccessToken: (stored?.channelAccessToken || envToken || "").trim(),
    targetId: (stored?.targetId || envTarget || "").trim(),
    useBroadcast: stored?.useBroadcast ?? !Boolean(stored?.targetId || envTarget),
    notifyOnNewOrder: stored?.notifyOnNewOrder ?? true,
    notifyOnSlipUpload: stored?.notifyOnSlipUpload ?? true,
    slipApprovedTemplate: stored?.slipApprovedTemplate ?? "",
    slipPendingTemplate: stored?.slipPendingTemplate ?? "",
    newOrderTemplate: stored?.newOrderTemplate ?? "",
  };
}

export async function sendLineMessages(
  messages: LineMessagePayload[],
  override?: Partial<LineNotifyConfig>,
): Promise<{ ok: boolean; skipped?: boolean; mode?: "push" | "broadcast"; error?: string }> {
  const cfg = { ...(await resolveEffectiveLineConfig()), ...override };
  if (!cfg.enabled || !cfg.channelAccessToken) {
    return { ok: false, skipped: true, error: "ยังไม่ได้เปิดใช้งานหรือกรอก LINE Channel Access Token" };
  }

  const usePush = Boolean(cfg.targetId) && !cfg.useBroadcast;
  const endpoint = usePush
    ? "https://api.line.me/v2/bot/message/push"
    : "https://api.line.me/v2/bot/message/broadcast";
  const body = usePush
    ? { to: cfg.targetId, messages: messages.slice(0, 5) }
    : { messages: messages.slice(0, 5) };

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.channelAccessToken}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(6500),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      return {
        ok: false,
        mode: usePush ? "push" : "broadcast",
        error: `LINE API ${res.status}: ${errText.slice(0, 220) || res.statusText}`,
      };
    }

    return { ok: true, mode: usePush ? "push" : "broadcast" };
  } catch (err) {
    return {
      ok: false,
      mode: usePush ? "push" : "broadcast",
      error: err instanceof Error ? err.message : "เชื่อมต่อ LINE API ไม่สำเร็จ",
    };
  }
}

export function getSafeSiteOrigin(origin?: string): string {
  if (origin && origin.startsWith("https://") && !origin.includes("localhost")) {
    return origin.replace(/\/+$/, "");
  }
  const envUrl = process.env.SITE_URL;
  if (envUrl && envUrl.startsWith("https://") && !envUrl.includes("localhost")) {
    return envUrl.replace(/\/+$/, "");
  }
  return "https://makiyano.wo-nad.workers.dev";
}

export async function notifyLineNewOrder(order: AppOrder, siteOrigin: string) {
  const cfg = await resolveEffectiveLineConfig();
  if (!cfg.enabled || !cfg.notifyOnNewOrder || !cfg.channelAccessToken) return;

  const safeOrigin = getSafeSiteOrigin(siteOrigin);
  const adminUrl = `${safeOrigin}/admin/orders`;
  const vars: Record<string, string | number> = {
    orderCode: order.orderCode,
    productName: order.productName,
    planLabel: order.planLabel,
    quantity: order.quantity,
    totalPrice: formatPrice(order.totalPrice),
    amount: formatPrice(order.totalPrice),
    customerName: order.customerName,
    name: order.customerName,
    contactInfo: order.contactInfo,
    note: order.note || "-",
    adminUrl,
  };

  let text: string;
  if (cfg.newOrderTemplate && cfg.newOrderTemplate.trim()) {
    text = renderTemplate(cfg.newOrderTemplate.trim(), vars);
  } else {
    const lines = [
      `🌸 มีออเดอร์ใหม่! #${order.orderCode}`,
      `สินค้า: ${order.productName} (${order.planLabel} × ${order.quantity})`,
      `ยอดชำระ: ${formatPrice(order.totalPrice)}`,
      `ลูกค้า: ${order.customerName}`,
      `ติดต่อ: ${order.contactInfo}`,
      ...(order.note ? [`หมายเหตุ: ${order.note}`] : []),
      `ดูออเดอร์: ${adminUrl}`,
    ];
    text = lines.join("\n");
  }

  const res = await sendLineMessages([{ type: "text", text }], cfg);
  if (!res.ok) {
    console.error("[LINE Notify] Failed to send new order alert:", res.error);
  }
}

export async function notifyLineSlipUploaded(order: AppOrder, siteOrigin: string, slipKey: string) {
  const cfg = await resolveEffectiveLineConfig();
  if (!cfg.enabled || !cfg.notifyOnSlipUpload || !cfg.channelAccessToken) return;

  const safeOrigin = getSafeSiteOrigin(siteOrigin);
  const isMatched = order.slipStatus === "approved" || order.slipVerifyStatus === "verified_bank";
  const adminUrl = `${safeOrigin}/admin/orders`;
  const amountStr =
    typeof order.slipAmount === "number" && order.slipAmount > 0
      ? formatPrice(order.slipAmount)
      : formatPrice(order.totalPrice);
  const verifyDetailStr = order.slipVerifyDetail || (isMatched ? "สลิปตรงและถูกต้อง" : "รอตรวจสอบ");
  const statusStr = order.slipStatus === "approved" ? "อนุมัติออเดอร์เรียบร้อยแล้ว ✓" : "รอแอดมินตรวจสอบ";

  const vars: Record<string, string | number> = {
    customerName: order.customerName,
    name: order.customerName,
    amount: amountStr,
    totalPrice: formatPrice(order.totalPrice),
    orderCode: order.orderCode,
    productName: order.productName,
    planLabel: order.planLabel,
    quantity: order.quantity,
    contactInfo: order.contactInfo,
    verifyDetail: verifyDetailStr,
    status: statusStr,
    adminUrl,
  };

  let text: string;
  const customTpl = isMatched ? cfg.slipApprovedTemplate : cfg.slipPendingTemplate;

  if (customTpl && customTpl.trim()) {
    text = renderTemplate(customTpl.trim(), vars);
  } else {
    const headerLine = isMatched
      ? `✅ ลูกค้า ${order.customerName} จ่ายแล้ว สลิปตรง`
      : `💸 ลูกค้าแนบสลิปโอนเงินแล้ว #${order.orderCode}`;

    const amountLine =
      typeof order.slipAmount === "number" && order.slipAmount > 0
        ? `ยอดชำระ: ${formatPrice(order.slipAmount)} (ยอดบิล ${formatPrice(order.totalPrice)})`
        : `ยอดบิล: ${formatPrice(order.totalPrice)}`;

    const verifyLine = order.slipVerifyDetail
      ? `ผลตรวจสลิป: ${isMatched ? "✓" : "⚠"} ${order.slipVerifyDetail}`
      : null;

    const lines = [
      headerLine,
      `รหัสออเดอร์: #${order.orderCode}`,
      `สินค้า: ${order.productName} (${order.planLabel} × ${order.quantity})`,
      amountLine,
      ...(verifyLine ? [verifyLine] : []),
      `สถานะ: ${statusStr}`,
      `ลูกค้า: ${order.customerName} (${order.contactInfo})`,
      `ตรวจสลิป & จัดการออเดอร์: ${adminUrl}`,
    ];
    text = lines.join("\n");
  }

  const messages: LineMessagePayload[] = [{ type: "text", text }];
  if (slipKey) {
    const url = `${safeOrigin}/media/${slipKey}`;
    messages.push({ type: "image", originalContentUrl: url, previewImageUrl: url });
  }

  const res = await sendLineMessages(messages, cfg);
  if (!res.ok) {
    console.warn("[LINE Notify] Failed to send slip upload message:", res.error, "- Attempting fallback to text-only");
    if (messages.length > 1) {
      const retryRes = await sendLineMessages([{ type: "text", text }], cfg);
      if (!retryRes.ok) {
        console.error("[LINE Notify] Failed to send fallback text message:", retryRes.error);
      }
    }
  }
}
