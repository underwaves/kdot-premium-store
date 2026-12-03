"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import { PairListEditor, StatusBanner, SubmitButton, type PairItem } from "@/components/admin/AdminUi";
import { ImageUploadField } from "@/components/admin/ImageUploadField";
import type { HomeCategoryCardsConfig, PaymentConfig, ShopSettings, ThemeColors } from "@/db/schema";
import {
  saveHomeCategoryCardsAction,
  saveHomeSectionTitlesAction,
  saveLineSettingsAction,
  saveSlipVerifySettingsAction,
  saveWebsiteSettingsAction,
  testLineNotifyAction,
} from "@/lib/admin/actions";
import {
  changePasswordAction,
  createAdminUserAction,
  type ActionState,
} from "@/lib/admin/auth-actions";
import { resolvePaymentConfig } from "@/lib/site";
import { parseYouTubeUrl } from "@/lib/youtube";

const emptyState: ActionState = { ok: false };

const DEFAULT_CATEGORY_CARDS: Record<
  "payment" | "credit" | "works" | "groups" | "contact",
  { no: string; en: string; defaultTitle: string; defaultDesc: string }
> = {
  payment: {
    no: "01",
    en: "Payment & Rules",
    defaultTitle: "ช่องทางชำระเงิน",
    defaultDesc: "ข้อมูลเลขบัญชีธนาคาร กติกาการโอนเงิน และระบบแนบสลิปตรวจสอบอัตโนมัติ",
  },
  credit: {
    no: "02",
    en: "Customer Reviews",
    defaultTitle: "เครดิต",
    defaultDesc: "เครดิตรีวิวและเสียงตอบรับจากลูกค้าจริง พร้อมคะแนนความพึงพอใจ",
  },
  works: {
    no: "03",
    en: "Work Showcase",
    defaultTitle: "ตัวอย่างงาน",
    defaultDesc: "แกลเลอรีผลงานตัดต่อวิดีโอ แต่งภาพ กราฟิก พร้อมรายละเอียด",
  },
  groups: {
    no: "04",
    en: "Group Showcase",
    defaultTitle: "ตัวอย่างกลุ่ม",
    defaultDesc: "ภาพตัวอย่างกลุ่มแอปพรีเมียม Netflix, Disney+, แอปตัดต่อ คลิกดูป้อปอัพและลิงก์ Google Drive",
  },
  contact: {
    no: "05",
    en: "Direct Channels",
    defaultTitle: "Contact",
    defaultDesc: "ช่องทางติดต่อ LINE, Facebook และโซเชียลทางการของร้าน",
  },
};

const THEME_PRESETS: { name: string; theme: ThemeColors }[] = [
  {
    name: "Japanese Minimal — Soft Sakura (ค่าเริ่มต้น)",
    theme: { primary: "#F4CBD4", secondary: "#A18C91", background: "#FFFAFA", foreground: "#66545A", accent: "#F8DDE3" },
  },
  {
    name: "Blush Milk Tea (ครีมอบอุ่น)",
    theme: { primary: "#EAD2CE", secondary: "#9E8782", background: "#FDF9F7", foreground: "#5F4F4C", accent: "#F5E3DF" },
  },
  {
    name: "Matcha Washi (เขียวมัทฉะอ่อน)",
    theme: { primary: "#D8E4D6", secondary: "#849483", background: "#FAFBF9", foreground: "#4C584C", accent: "#E7F0E5" },
  },
  {
    name: "Mist Lavender (ม่วงละมุน)",
    theme: { primary: "#E3DAF0", secondary: "#8F85A3", background: "#FCFAFF", foreground: "#564F66", accent: "#EFE9F7" },
  },
  {
    name: "Editorial Mono (โมเดิร์นมินิมอล)",
    theme: { primary: "#E2E4E9", secondary: "#6E7380", background: "#FAFAFB", foreground: "#3F434D", accent: "#ECEEF2" },
  },
];

function previewOnColor(hex: string) {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#66545A";
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.62 ? "#66545A" : "#FFFFFF";
}

type LineSummary = {
  enabled: boolean;
  hasToken: boolean;
  targetId: string;
  useBroadcast: boolean;
  notifyOnNewOrder: boolean;
  notifyOnSlipUpload: boolean;
  slipApprovedTemplate: string;
  slipPendingTemplate: string;
  newOrderTemplate: string;
};

type SlipVerifySummary = {
  provider: "none" | "slip2go" | "slipok" | "easyslip";
  branchId: string;
  hasApiKey: boolean;
  apiUrl?: string;
  autoApproveMatched: boolean;
  strictAccountMatch: boolean;
};

export function SettingsManager({
  settings,
  userRole,
  lineSummary,
  slipVerifySummary,
}: {
  settings: ShopSettings;
  userRole: "owner" | "editor";
  lineSummary: LineSummary;
  slipVerifySummary: SlipVerifySummary;
}) {
  const [siteState, siteAction] = useActionState(saveWebsiteSettingsAction, emptyState);
  const [lineState, lineAction] = useActionState(saveLineSettingsAction, emptyState);
  const [slipVerifyState, slipVerifyAction] = useActionState(saveSlipVerifySettingsAction, emptyState);
  const [lineTestState, setLineTestState] = useState<ActionState | null>(null);
  const [testingLine, startTestTransition] = useTransition();
  const [lineEnabled, setLineEnabled] = useState(lineSummary.enabled);
  const [lineUseBroadcast, setLineUseBroadcast] = useState(lineSummary.useBroadcast);
  const [lineNotifyOrder, setLineNotifyOrder] = useState(lineSummary.notifyOnNewOrder);
  const [lineNotifySlip, setLineNotifySlip] = useState(lineSummary.notifyOnSlipUpload);
  const [slipApprovedTemplate, setSlipApprovedTemplate] = useState(lineSummary.slipApprovedTemplate || "");
  const [slipPendingTemplate, setSlipPendingTemplate] = useState(lineSummary.slipPendingTemplate || "");
  const [newOrderTemplate, setNewOrderTemplate] = useState(lineSummary.newOrderTemplate || "");
  const [lineTokenInput, setLineTokenInput] = useState("");
  const [slipProvider, setSlipProvider] = useState<"none" | "slip2go" | "slipok" | "easyslip">(slipVerifySummary.provider);
  const [slipApiKeyInput, setSlipApiKeyInput] = useState("");
  const [slipAutoApprove, setSlipAutoApprove] = useState(slipVerifySummary.autoApproveMatched);
  const [slipStrictAccount, setSlipStrictAccount] = useState(slipVerifySummary.strictAccountMatch);
  const [pwState, pwAction] = useActionState(changePasswordAction, emptyState);
  const [addAdminState, addAdminAction] = useActionState(createAdminUserAction, emptyState);
  const [cardsState, cardsAction] = useActionState(saveHomeCategoryCardsAction, emptyState);
  const [titlesState, titlesAction] = useActionState(saveHomeSectionTitlesAction, emptyState);

  const [homeCategoriesTitle, setHomeCategoriesTitle] = useState(
    settings.homeCategoriesTitle ?? "เลือกสำรวจตามหมวดหมู่",
  );
  const [homeWorksTitle, setHomeWorksTitle] = useState(
    settings.homeWorksTitle ?? "ผลงานคัดสรรจากทางร้าน",
  );
  const [homeAnnouncementsTitle, setHomeAnnouncementsTitle] = useState(
    settings.homeAnnouncementsTitle ?? "ประกาศ & โปรโมชันล่าสุด",
  );
  const [homeVideosTitle, setHomeVideosTitle] = useState(
    settings.homeVideosTitle ?? "ตัวอย่างวิดีโอจากทางร้าน",
  );

  const [logoKey, setLogoKey] = useState<string | null>(settings.logoKey);
  const [heroBannerKey, setHeroBannerKey] = useState<string | null>(settings.heroBannerKey);
  const [theme, setTheme] = useState<ThemeColors>(settings.theme);
  const [youtubeMusicUrl, setYoutubeMusicUrl] = useState(settings.youtubeMusicUrl);
  const [footerLinks, setFooterLinks] = useState<PairItem[]>(
    settings.footerLinks.map((l) => ({ a: l.label, b: l.href })),
  );
  const [payment, setPayment] = useState<PaymentConfig>(() => resolvePaymentConfig(settings.paymentConfig));
  const [preNotesText, setPreNotesText] = useState(() =>
    resolvePaymentConfig(settings.paymentConfig).preTransferNotes.join("\n"),
  );
  const [agreementsText, setAgreementsText] = useState(() =>
    resolvePaymentConfig(settings.paymentConfig).agreements.join("\n"),
  );
  const [categoryCards, setCategoryCards] = useState<HomeCategoryCardsConfig>(() => {
    const existing = settings.homeCategoryCards ?? {};
    return {
      payment: {
        title: existing.payment?.title || DEFAULT_CATEGORY_CARDS.payment.defaultTitle,
        desc: existing.payment?.desc || DEFAULT_CATEGORY_CARDS.payment.defaultDesc,
      },
      credit: {
        title: existing.credit?.title || DEFAULT_CATEGORY_CARDS.credit.defaultTitle,
        desc: existing.credit?.desc || DEFAULT_CATEGORY_CARDS.credit.defaultDesc,
      },
      works: {
        title: existing.works?.title || DEFAULT_CATEGORY_CARDS.works.defaultTitle,
        desc: existing.works?.desc || DEFAULT_CATEGORY_CARDS.works.defaultDesc,
      },
      groups: {
        title: existing.groups?.title || DEFAULT_CATEGORY_CARDS.groups.defaultTitle,
        desc: existing.groups?.desc || DEFAULT_CATEGORY_CARDS.groups.defaultDesc,
      },
      contact: {
        title: existing.contact?.title || DEFAULT_CATEGORY_CARDS.contact.defaultTitle,
        desc: existing.contact?.desc || DEFAULT_CATEGORY_CARDS.contact.defaultDesc,
      },
    };
  });

  const ytMusicPreview = parseYouTubeUrl(youtubeMusicUrl);

  const colorFields: { key: keyof ThemeColors; label: string; hint: string }[] = [
    { key: "primary", label: "Primary (สีปุ่มหลัก)", hint: "ปุ่ม CTA หลักและโลโก้สำรอง" },
    { key: "secondary", label: "Secondary (สีรอง)", hint: "ไฮไลต์หัวข้อและโฟกัส" },
    { key: "background", label: "Background (สีพื้นหลัง)", hint: "สีพื้นกระดาษของทั้งเว็บไซต์" },
    { key: "foreground", label: "Text (สีตัวอักษร)", hint: "สีข้อความหลักและเส้นกรอบ" },
    { key: "accent", label: "Accent (สีเน้น)", hint: "ป้ายกำกับ จุดเด่น และ Hover" },
  ];

  return (
    <div className="space-y-10">
      {/* Quick Jump Navigation Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#F4CBD4] bg-white p-3.5 text-xs shadow-xs">
        <span className="font-bold text-[#8D6874] text-xs px-1 flex items-center gap-1">
          <span>⚡</span> เมนูลัด:
        </span>
        <a href="#site-identity" className="chip min-h-8 px-3 text-xs text-[#66545A] hover:bg-[#FCECEF]">
          🏷️ ข้อมูลร้าน & โลโก้
        </a>
        <a href="#section-titles" className="chip min-h-8 px-3 text-xs text-[#66545A] hover:bg-[#FCECEF]">
          📌 หัวข้อส่วนต่าง ๆ
        </a>
        <a
          href="#category-cards"
          className="chip min-h-8 px-3 text-xs font-bold text-[#D45879] bg-[#FFF0F3] border-[#F4CBD4] hover:bg-[#FCECEF] shadow-xs"
        >
          🗂️ การ์ด 5 กล่องหน้าแรก (แก้ไขข้อความ)
        </a>
        <a href="#theme-section" className="chip min-h-8 px-3 text-xs text-[#66545A] hover:bg-[#FCECEF]">
          🌸 สีธีม & เพลง
        </a>
        <a href="#payment" className="chip min-h-8 px-3 text-xs text-[#66545A] hover:bg-[#FCECEF]">
          💳 ช่องทางโอนเงิน
        </a>
        <a href="#line" className="chip min-h-8 px-3 text-xs text-[#66545A] hover:bg-[#FCECEF]">
          💬 แจ้งเตือน LINE
        </a>
        <a href="#slip-verify" className="chip min-h-8 px-3 text-xs text-[#66545A] hover:bg-[#FCECEF]">
          🧾 ตรวจสลิป
        </a>
      </div>

      <form id="site-identity" action={siteAction} className="space-y-8 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <StatusBanner state={siteState} />

        <input type="hidden" name="logoKey" value={logoKey ?? ""} />
        <input type="hidden" name="heroBannerKey" value={heroBannerKey ?? ""} />
        <input type="hidden" name="themePrimary" value={theme.primary} />
        <input type="hidden" name="themeSecondary" value={theme.secondary} />
        <input type="hidden" name="themeBackground" value={theme.background} />
        <input type="hidden" name="themeForeground" value={theme.foreground} />
        <input type="hidden" name="themeAccent" value={theme.accent} />
        <input
          type="hidden"
          name="footerLinks"
          value={JSON.stringify(footerLinks.map((l) => ({ label: l.a, href: l.b })))}
        />
        <input
          type="hidden"
          name="paymentConfig"
          value={JSON.stringify({
            ...payment,
            preTransferNotes: preNotesText
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean),
            agreements: agreementsText
              .split(/\r?\n/)
              .map((s) => s.trim())
              .filter(Boolean),
          })}
        />
        <input
          type="hidden"
          name="homeCategoryCards"
          value={JSON.stringify(categoryCards)}
        />

        {/* Identity & Media */}
        <div className="grid gap-6 md:grid-cols-2">
          <ImageUploadField
            label="โลโก้ร้าน / รูปโปรไฟล์ (Profile / Logo)"
            value={logoKey}
            aspect="aspect-square max-w-[14rem]"
            hint="ใช้เป็นรูปโปรไฟล์ร้าน และรูปภาพแสดงตอนแชร์/แปะลิงก์เว็บ (แนะนำสี่เหลี่ยมจัตุรัส PNG / WebP)"
            onChange={(m) => setLogoKey(m?.key ?? null)}
          />
          <ImageUploadField
            label="ภาพประกอบ Hero หน้าแรก (Banner Artwork)"
            value={heroBannerKey}
            aspect="aspect-[4/5] max-w-[16rem]"
            hint="แนะนำแนวตั้ง 4:5 หรือสี่เหลี่ยมจัตุรัส"
            onChange={(m) => setHeroBannerKey(m?.key ?? null)}
          />
        </div>

        <div className="grid gap-5 border-t border-line pt-6 sm:grid-cols-2">
          <div>
            <label className="t-label mb-1.5 block text-muted">ชื่อเว็บไซต์ (Title Bar &amp; SEO) *</label>
            <input name="siteName" required defaultValue={settings.siteName} className="field" />
          </div>
          <div>
            <label className="t-label mb-1.5 block text-muted">คำอธิบายสำหรับ SEO (Meta Description)</label>
            <input name="seoDescription" defaultValue={settings.seoDescription} className="field" />
          </div>
        </div>

        {/* Hero Copy */}
        <div className="space-y-4 border-t border-line pt-6">
          <h2 className="t-headline text-lg">ข้อความส่วน Hero หน้าแรก</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="t-label mb-1.5 block text-muted">Eyebrow (ข้อความแถวบนสุด)</label>
              <input name="heroEyebrow" defaultValue={settings.heroEyebrow} className="field" />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">พาดหัวหลัก (Hero Title)</label>
              <input name="heroTitle" defaultValue={settings.heroTitle} className="field" />
            </div>
          </div>
          <div>
            <label className="t-label mb-1.5 block text-muted">คำอธิบายใต้พาดหัว (Hero Subtitle)</label>
            <textarea name="heroSubtitle" defaultValue={settings.heroSubtitle} className="field !min-h-[5rem]" />
          </div>
        </div>

        {/* Homepage Section Titles */}
        <div id="section-titles" className="space-y-4 border-t border-line pt-6">
          <StatusBanner state={titlesState} />
          <div>
            <h2 className="t-headline text-lg">หัวข้อส่วนต่าง ๆ บนหน้าแรก (Homepage Section Titles)</h2>
            <p className="text-xs text-muted">
              ปรับเปลี่ยนข้อความหัวข้อในแต่ละส่วนของหน้าแรกได้ตามต้องการ (แสดงแบบข้อความกะทัดรัด)
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="t-label mb-1.5 block text-muted">หัวข้อหมวดหมู่ (Categories)</label>
              <input
                name="homeCategoriesTitle"
                value={homeCategoriesTitle}
                onChange={(e) => setHomeCategoriesTitle(e.target.value)}
                placeholder="เลือกสำรวจตามหมวดหมู่"
                className="field"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">หัวข้อผลงานคัดสรร (Featured Works)</label>
              <input
                name="homeWorksTitle"
                value={homeWorksTitle}
                onChange={(e) => setHomeWorksTitle(e.target.value)}
                placeholder="ผลงานคัดสรรจากทางร้าน"
                className="field"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">หัวข้อประกาศ (Announcements)</label>
              <input
                name="homeAnnouncementsTitle"
                value={homeAnnouncementsTitle}
                onChange={(e) => setHomeAnnouncementsTitle(e.target.value)}
                placeholder="ประกาศ & โปรโมชันล่าสุด"
                className="field"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">หัวข้อตัวอย่างวิดีโอ (Video Showcase)</label>
              <input
                name="homeVideosTitle"
                value={homeVideosTitle}
                onChange={(e) => setHomeVideosTitle(e.target.value)}
                placeholder="ตัวอย่างวิดีโอจากทางร้าน"
                className="field"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F8DDE3]/60 pt-3">
            <p className="text-xs text-muted">
              💡 ปรับเปลี่ยนข้อความหัวข้อแล้วกดปุ่มบันทึกนี้ได้ทันที หรือกดบันทึกทั้งหมดด้านล่างก็ได้ค่ะ
            </p>
            <SubmitButton formAction={titlesAction} label="💾 บันทึกหัวข้อส่วนต่าง ๆ บนหน้าแรก" />
          </div>
        </div>

        {/* Category Navigation Bento Cards Link Callout */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F4CBD4] bg-[#FFF5F7] p-5">
          <div>
            <span className="t-label text-[#8D6874]">HOMEPAGE BENTO CARDS</span>
            <h2 className="t-headline text-lg text-[#66545A]">
              ข้อความการ์ดหมวดหมู่ 5 กล่องบนหน้าแรก (Category Navigation Cards)
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              แยกฟอร์มจัดการและปุ่มบันทึกไว้ด้านล่าง เพื่อให้แก้ไขข้อความการ์ด 5 กล่องและกดบันทึกได้ทันที
            </p>
          </div>
          <a href="#category-cards" className="btn btn-primary min-h-10 px-4 text-xs">
            ไปที่ช่องแก้ไขการ์ด 5 กล่อง ↓
          </a>
        </div>

        {/* YouTube Background Music */}
        <div className="space-y-4 border-t border-line pt-6">
          <div>
            <h2 className="t-headline text-lg">เพลงประกอบร้านจาก YouTube (YouTube Music Player)</h2>
            <p className="text-xs text-muted">
              วางลิงก์เพลงหรือเพลย์ลิสต์ YouTube เพื่อให้ลูกค้ากดเปิดฟังผ่านตัวเล่นเพลงลอยบนหน้าร้านได้ทุกหน้า
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="t-label mb-1.5 block text-muted">ชื่อเพลงที่แสดงบนตัวเล่น</label>
              <input
                name="youtubeMusicTitle"
                defaultValue={settings.youtubeMusicTitle}
                placeholder="เช่น Sakura Lo-Fi Chill ♪"
                className="field"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">ลิงก์ YouTube (watch / youtu.be / shorts / playlist)</label>
              <input
                name="youtubeMusicUrl"
                value={youtubeMusicUrl}
                onChange={(e) => setYoutubeMusicUrl(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=..."
                className="field"
              />
            </div>
          </div>
          {ytMusicPreview.thumbnailUrl ? (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ytMusicPreview.thumbnailUrl} alt="" className="h-12 w-20 rounded-lg object-cover" />
              <div className="text-xs">
                <p className="font-semibold text-ink">ตรวจพบวิดีโอ YouTube พร้อมเล่น</p>
                <p className="t-num text-muted">Video ID: {ytMusicPreview.videoId}</p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Home Page Sample Videos (managed in /admin/videos) */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#F4CBD4] bg-[#FCECEF]/45 p-5">
          <div>
            <h2 className="t-headline text-lg">ตัวอย่างวิดีโอหน้าหลัก (Home Video Showcase)</h2>
            <p className="mt-0.5 text-xs text-muted">
              แยกไปที่เมนู &ldquo;ตัวอย่าง VDO ร้าน&rdquo; เพื่อให้อัปโหลดไฟล์ MP4 / WebM / MOV และภาพปกของร้านได้สะดวกขึ้น
              (ตอนนี้มี <strong className="t-num text-ink">{(settings.homeVideos ?? []).length}</strong> คลิป)
            </p>
          </div>
          <Link href="/admin/videos" className="btn btn-primary min-h-10 px-4 text-xs">
            อัปโหลด & จัดการ VDO ร้าน →
          </Link>
        </div>

        {/* Theme Colors */}
        <div id="theme-section" className="space-y-5 border-t border-line pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="t-headline text-lg">ชุดสีและธีมเว็บไซต์ (Theme Palette)</h2>
              <p className="text-xs text-muted">เปลี่ยนแปลงแล้วมีผลกับทั้งเว็บไซต์ทันที</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {THEME_PRESETS.map((p) => (
                <button
                  key={p.name}
                  type="button"
                  onClick={() => setTheme(p.theme)}
                  className="chip min-h-8 px-3 text-xs"
                >
                  <span
                    className="size-3 rounded-full border border-black/15"
                    style={{ background: p.theme.accent }}
                  />
                  <span>{p.name}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {colorFields.map((cf) => (
              <div key={cf.key} className="rounded-xl border border-line bg-paper p-3">
                <label className="text-xs font-semibold block">{cf.label}</label>
                <p className="mt-0.5 text-[0.7rem] text-muted">{cf.hint}</p>
                <div className="mt-2.5 flex items-center gap-2">
                  <input
                    type="color"
                    value={theme[cf.key]}
                    onChange={(e) => setTheme({ ...theme, [cf.key]: e.target.value.toUpperCase() })}
                    className="h-9 w-11 cursor-pointer rounded border border-line bg-transparent p-0.5"
                  />
                  <input
                    type="text"
                    value={theme[cf.key]}
                    onChange={(e) => setTheme({ ...theme, [cf.key]: e.target.value })}
                    className="field !min-h-9 t-num !px-2 text-xs"
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Live theme preview */}
          <div
            className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-5"
            style={{
              backgroundColor: theme.background,
              color: theme.foreground,
              borderColor: theme.primary,
            }}
          >
            <div>
              <span
                className="inline-block rounded-full px-3 py-0.5 text-[0.7rem] font-semibold uppercase"
                style={{ backgroundColor: theme.accent, color: previewOnColor(theme.accent) }}
              >
                Preview Theme
              </span>
              <p className="t-headline mt-2 text-xl" style={{ color: theme.foreground }}>
                ตัวอย่างการจับคู่สีบนหน้าร้านจริง
              </p>
              <p className="text-xs opacity-75">ตัวอักษรและพื้นหลังควรมองเห็นชัดเจนอ่านง่าย</p>
            </div>
            <div className="flex gap-2">
              <span
                className="rounded-xl border px-4 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: theme.primary,
                  color: previewOnColor(theme.primary),
                  borderColor: theme.primary,
                }}
              >
                ปุ่มหลัก
              </span>
              <span
                className="rounded-xl px-4 py-2 text-xs font-semibold"
                style={{ backgroundColor: theme.secondary, color: previewOnColor(theme.secondary) }}
              >
                สีรอง
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="space-y-5 border-t border-line pt-6">
          <h2 className="t-headline text-lg">ตั้งค่า Footer</h2>
          <div>
            <label className="t-label mb-1.5 block text-muted">ข้อความแนะนำใน Footer</label>
            <textarea name="footerText" defaultValue={settings.footerText} className="field !min-h-[4.5rem]" />
          </div>
          <PairListEditor
            label="ลิงก์เพิ่มเติมใน Footer"
            items={footerLinks}
            onChange={setFooterLinks}
            aLabel="ชื่อลิงก์"
            bLabel="URL (เช่น /credit หรือ https://...)"
            addLabel="+ เพิ่มลิงก์ Footer"
          />
          <div>
            <label className="t-label mb-1.5 block text-muted">ข้อความ Copyright</label>
            <input name="copyrightText" defaultValue={settings.copyrightText} className="field" />
          </div>
        </div>

        {/* Payment Page Settings (/payment) */}
        <div id="payment" className="space-y-5 border-t border-line pt-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="t-headline text-lg">หน้าชำระเงิน &amp; ข้อตกลงก่อนโอน (/payment)</h2>
              <p className="text-xs text-muted">แสดงทั้งในหน้า /payment และสรุปหลังลูกค้ากดสั่งแอปในหน้า /order</p>
            </div>
            <Link href="/payment" target="_blank" className="btn btn-ghost !py-1.5 text-xs">
              ดูหน้าชำระเงินจริง ↗
            </Link>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="t-label mb-1.5 block text-muted">ข้อความใต้ชื่อร้าน</label>
              <input
                value={payment.subtitle}
                onChange={(e) => setPayment({ ...payment, subtitle: e.target.value })}
                className="field"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">ป้ายชื่อเจ้าของบัญชี / แอปธนาคาร</label>
              <input
                value={payment.bankBadge}
                onChange={(e) => setPayment({ ...payment, bankBadge: e.target.value })}
                placeholder="เช่น K plus : นีสรีน ตะเหยง"
                className="field"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">ชื่อธนาคาร</label>
              <input
                value={payment.bankName}
                onChange={(e) => setPayment({ ...payment, bankName: e.target.value })}
                placeholder="เช่น กสิกรไทย"
                className="field"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">เลขที่บัญชี</label>
              <input
                value={payment.accountNumber}
                onChange={(e) => setPayment({ ...payment, accountNumber: e.target.value })}
                placeholder="191-308-1419"
                className="field t-num font-bold"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">หัวข้อเตือนโน๊ตสลิป</label>
              <input
                value={payment.slipNotePrompt}
                onChange={(e) => setPayment({ ...payment, slipNotePrompt: e.target.value })}
                className="field"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">ข้อความที่ให้ลูกค้าโน๊ตในสลิป</label>
              <input
                value={payment.slipNoteValue}
                onChange={(e) => setPayment({ ...payment, slipNoteValue: e.target.value })}
                className="field"
              />
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <div>
              <label className="t-label mb-1.5 block text-muted">
                หัวข้อ &amp; รายการ &ldquo;อ่านก่อนโอนนะคะ&rdquo; (แยกบรรทัดละ 1 ข้อ)
              </label>
              <input
                value={payment.preTransferTitle}
                onChange={(e) => setPayment({ ...payment, preTransferTitle: e.target.value })}
                className="field mb-2"
              />
              <textarea
                value={preNotesText}
                onChange={(e) => setPreNotesText(e.target.value)}
                rows={5}
                className="field !min-h-[7rem]"
              />
            </div>
            <div>
              <label className="t-label mb-1.5 block text-muted">
                หัวข้อ &amp; รายการ &ldquo;ข้อตกลงสำคัญ&rdquo; (แยกบรรทัดละ 1 ข้อ)
              </label>
              <input
                value={payment.agreementsTitle}
                onChange={(e) => setPayment({ ...payment, agreementsTitle: e.target.value })}
                className="field mb-2"
              />
              <textarea
                value={agreementsText}
                onChange={(e) => setAgreementsText(e.target.value)}
                rows={5}
                className="field !min-h-[7rem]"
              />
            </div>
          </div>

          <ImageUploadField
            label="รูป QR พร้อมเพย์ (ถ้ามี — ไม่ใส่ก็ได้)"
            value={payment.qrImageKey ?? null}
            aspect="aspect-square max-w-[14rem]"
            hint="ถ้าอัปโหลดไว้ ระบบจะแสดง QR ใต้เลขบัญชีในหน้า /payment ให้อัตโนมัติ"
            onChange={(m) => setPayment({ ...payment, qrImageKey: m?.key ?? null })}
          />
        </div>

        <div className="flex justify-end border-t border-line pt-5">
          <SubmitButton label="บันทึกการตั้งค่าเว็บไซต์ทั้งหมด" />
        </div>
      </form>

      {/* Category Navigation Bento Cards Copy Editor */}
      <form
        id="category-cards"
        action={cardsAction}
        className="space-y-6 rounded-2xl border border-[#F4CBD4] bg-surface p-6 sm:p-8 shadow-[0_4px_24px_-8px_rgba(244,203,212,0.45)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F8DDE3] pb-4">
          <div>
            <span className="t-label text-[#8D6874]">HOMEPAGE BENTO CARDS</span>
            <h2 className="t-headline text-lg sm:text-xl text-[#66545A]">
              ข้อความการ์ดหมวดหมู่ 5 กล่องบนหน้าแรก (Category Navigation Cards)
            </h2>
            <p className="mt-1 text-xs text-muted">
              แก้ไขข้อความหัวข้อและคำอธิบายใต้การ์ดทั้ง 5 กล่องบนหน้าแรกได้ตามต้องการ (แสดงข้อความปัจจุบันให้แก้ไขได้ทันที)
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setCategoryCards({
                payment: { title: DEFAULT_CATEGORY_CARDS.payment.defaultTitle, desc: DEFAULT_CATEGORY_CARDS.payment.defaultDesc },
                credit: { title: DEFAULT_CATEGORY_CARDS.credit.defaultTitle, desc: DEFAULT_CATEGORY_CARDS.credit.defaultDesc },
                works: { title: DEFAULT_CATEGORY_CARDS.works.defaultTitle, desc: DEFAULT_CATEGORY_CARDS.works.defaultDesc },
                groups: { title: DEFAULT_CATEGORY_CARDS.groups.defaultTitle, desc: DEFAULT_CATEGORY_CARDS.groups.defaultDesc },
                contact: { title: DEFAULT_CATEGORY_CARDS.contact.defaultTitle, desc: DEFAULT_CATEGORY_CARDS.contact.defaultDesc },
              })
            }
            className="chip min-h-8 px-2.5 text-[11px] text-[#8D6874] hover:bg-[#FCECEF]"
          >
            ↺ คืนค่าข้อความเริ่มต้นทั้ง 5 กล่อง
          </button>
        </div>

        <StatusBanner state={cardsState} />

        <input type="hidden" name="homeCategoryCards" value={JSON.stringify(categoryCards)} />
        <input type="hidden" name="homeCategoriesTitle" value={homeCategoriesTitle} />
        <input type="hidden" name="homeWorksTitle" value={homeWorksTitle} />
        <input type="hidden" name="homeAnnouncementsTitle" value={homeAnnouncementsTitle} />
        <input type="hidden" name="homeVideosTitle" value={homeVideosTitle} />

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {(
            [
              "payment",
              "credit",
              "works",
              "groups",
              "contact",
            ] as const
          ).map((cardKey) => {
            const meta = DEFAULT_CATEGORY_CARDS[cardKey];
            const cardData = categoryCards[cardKey] ?? {};
            const currentTitle = cardData.title ?? meta.defaultTitle;
            const currentDesc = cardData.desc ?? meta.defaultDesc;

            return (
              <div
                key={cardKey}
                className="rounded-2xl border border-[#F4CBD4] bg-[#FFFAFA] p-4 text-xs space-y-3 shadow-xs hover:border-[#E8A5B6] transition-colors"
              >
                <div className="flex items-center justify-between gap-2 border-b border-[#F8DDE3] pb-2">
                  <span className="font-bold text-[#D45879] flex items-center gap-1.5">
                    <span className="t-num text-[11px] font-semibold text-[#8D6874]">
                      ({meta.no})
                    </span>
                    <span>{meta.en}</span>
                  </span>
                  <span className="text-[10px] text-[#8D6874] rounded-full bg-[#FCECEF] px-2 py-0.5">
                    กล่อง {meta.no}
                  </span>
                </div>

                <div>
                  <label className="t-label mb-1 block text-muted font-semibold">
                    หัวข้อในการ์ด (Title)
                  </label>
                  <input
                    type="text"
                    name={`${cardKey}_title`}
                    value={currentTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCategoryCards((prev) => ({
                        ...prev,
                        [cardKey]: {
                          ...prev[cardKey],
                          title: val,
                        },
                      }));
                    }}
                    placeholder={meta.defaultTitle}
                    className="field !min-h-9 text-xs bg-white text-ink font-medium"
                  />
                </div>

                <div>
                  <label className="t-label mb-1 block text-muted font-semibold">
                    คำอธิบายในการ์ด (Description) *
                  </label>
                  <textarea
                    rows={3}
                    name={`${cardKey}_desc`}
                    value={currentDesc}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCategoryCards((prev) => ({
                        ...prev,
                        [cardKey]: {
                          ...prev[cardKey],
                          desc: val,
                        },
                      }));
                    }}
                    placeholder={meta.defaultDesc}
                    className="field !min-h-[4.5rem] text-xs bg-white text-ink leading-relaxed"
                  />
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <p className="text-xs text-muted">
            💡 แก้ไขข้อความในช่องด้านบน แล้วกดปุ่ม &ldquo;บันทึกข้อความการ์ดหน้าแรก&rdquo; ด้านขวาเพื่ออัปเดตทันทีค่ะ
          </p>
          <SubmitButton label="💾 บันทึกข้อความการ์ดหน้าแรก (5 กล่อง)" />
        </div>
      </form>

      {/* LINE Messaging API Notifications */}
      <form id="line" action={lineAction} className="space-y-5 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
          <div>
            <span className="t-label text-muted">LINE MESSAGING API</span>
            <h2 className="t-headline mt-0.5 text-lg">แจ้งเตือนผ่าน LINE (ออเดอร์ใหม่ &amp; สลิปโอนเงิน)</h2>
            <p className="mt-1 text-xs text-muted">
              ส่งแจ้งเตือนออเดอร์ใหม่และรูปสลิปโอนเงินเข้า LINE OA ของร้านอัตโนมัติ (รองรับทั้ง Broadcast OA และ Push ถึง User/Group ID)
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-bold ${
              lineSummary.enabled && (lineSummary.hasToken || lineTokenInput.trim())
                ? "bg-emerald-50 text-emerald-700"
                : "bg-paper text-muted"
            }`}
          >
            {lineSummary.enabled && (lineSummary.hasToken || lineTokenInput.trim()) ? "เปิดใช้งานอยู่ ✓" : "ยังไม่เชื่อมต่อ"}
          </span>
        </div>

        <StatusBanner state={lineState} />
        {lineTestState ? <StatusBanner state={lineTestState} /> : null}

        <input
          type="hidden"
          name="channelAccessToken"
          value={lineTokenInput.trim() ? lineTokenInput.trim() : lineSummary.hasToken ? "__KEEP__" : ""}
        />

        <div className="flex flex-wrap gap-5 text-sm">
          <label className="flex cursor-pointer items-center gap-2 font-semibold text-ink">
            <input
              type="checkbox"
              name="enabled"
              checked={lineEnabled}
              onChange={(e) => setLineEnabled(e.target.checked)}
              className="size-4 accent-[#D99CAC]"
            />
            เปิดระบบแจ้งเตือนผ่าน LINE
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-ink">
            <input
              type="checkbox"
              name="notifyOnNewOrder"
              checked={lineNotifyOrder}
              onChange={(e) => setLineNotifyOrder(e.target.checked)}
              className="size-4 accent-[#D99CAC]"
            />
            แจ้งเตือนเมื่อมีออเดอร์ใหม่
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-ink">
            <input
              type="checkbox"
              name="notifyOnSlipUpload"
              checked={lineNotifySlip}
              onChange={(e) => setLineNotifySlip(e.target.checked)}
              className="size-4 accent-[#D99CAC]"
            />
            แจ้งเตือนพร้อมส่งรูปสลิปเมื่อลูกค้าแนบสลิป
          </label>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="t-label mb-1.5 block text-muted">
              Channel Access Token (Long-lived) {lineSummary.hasToken ? "· บันทึกไว้แล้ว" : ""}
            </label>
            <input
              type="password"
              value={lineTokenInput}
              onChange={(e) => setLineTokenInput(e.target.value)}
              autoComplete="off"
              placeholder={
                lineSummary.hasToken
                  ? "บันทึก Token ไว้แล้ว (ปล่อยว่างเพื่อใช้ค่าเดิม หรือวาง Token ใหม่)"
                  : "วาง Channel Access Token จาก LINE Developers"
              }
              className="field text-xs"
            />
          </div>

          <div>
            <label className="t-label mb-1.5 block text-muted">LINE User ID / Group ID (ถ้าเลือกแบบ Push เฉพาะคน/กลุ่ม)</label>
            <input
              name="targetId"
              defaultValue={lineSummary.targetId}
              disabled={lineUseBroadcast}
              placeholder="เช่น U1234567890abcdef... หรือ C1234..."
              className="field text-xs disabled:opacity-50"
            />
            <label className="mt-2 flex cursor-pointer items-center gap-2 text-xs font-medium text-muted">
              <input
                type="checkbox"
                name="useBroadcast"
                checked={lineUseBroadcast}
                onChange={(e) => setLineUseBroadcast(e.target.checked)}
                className="size-3.5 accent-[#D99CAC]"
              />
              ส่งแบบ Broadcast ถึงเพื่อนทุกคนใน LINE OA (ไม่ต้องกรอก User ID)
            </label>
          </div>
        </div>

        {/* Custom Notification Message Templates */}
        <div className="space-y-4 rounded-2xl border border-[#F4CBD4] bg-white p-5 sm:p-6 shadow-xs">
          <div className="border-b border-[#F8DDE3] pb-3">
            <span className="t-label text-[#8D6874]">NOTIFICATION TEMPLATES</span>
            <h3 className="t-headline text-base text-[#66545A]">
              💬 ปรับแต่งข้อความแจ้งเตือนเข้า LINE (Notification Templates)
            </h3>
            <p className="mt-1 text-xs text-muted">
              กำหนดรูปแบบข้อความที่จะให้แจ้งเตือนเข้า LINE ได้เองตามต้องการ (สามารถใส่แท็กตัวแปรเพื่อให้ระบบดึงข้อมูลอัตโนมัติ)
            </p>
          </div>

          <div className="rounded-xl bg-[#FFF8FA] p-3 text-xs text-[#8D6874] border border-[#F8DDE3]">
            <p className="font-semibold text-[#66545A] mb-1">🏷️ ตัวแปรที่ใช้แทรกในข้อความได้:</p>
            <div className="flex flex-wrap gap-2 text-[11px] font-mono">
              <span className="rounded bg-white px-2 py-0.5 border border-[#F4CBD4] text-[#D45879]">{"{customerName}"}</span>
              <span className="text-muted self-center">= ชื่อลูกค้า</span>
              <span className="rounded bg-white px-2 py-0.5 border border-[#F4CBD4] text-[#D45879]">{"{amount}"}</span>
              <span className="text-muted self-center">= ยอดชำระ</span>
              <span className="rounded bg-white px-2 py-0.5 border border-[#F4CBD4] text-[#D45879]">{"{orderCode}"}</span>
              <span className="text-muted self-center">= รหัสออเดอร์</span>
              <span className="rounded bg-white px-2 py-0.5 border border-[#F4CBD4] text-[#D45879]">{"{productName}"}</span>
              <span className="text-muted self-center">= ชื่อสินค้า</span>
              <span className="rounded bg-white px-2 py-0.5 border border-[#F4CBD4] text-[#D45879]">{"{verifyDetail}"}</span>
              <span className="text-muted self-center">= ผลตรวจสลิป</span>
              <span className="rounded bg-white px-2 py-0.5 border border-[#F4CBD4] text-[#D45879]">{"{adminUrl}"}</span>
              <span className="text-muted self-center">= ลิงก์ดูออเดอร์</span>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="t-label mb-1.5 flex flex-wrap items-center justify-between gap-1 text-muted">
                <span className="font-semibold text-[#66545A]">1. ข้อความเมื่อสลิปตรง / ชำระเงินสำเร็จ (Slip Matched)</span>
                <span className="text-[11px] text-[#D45879]">ปล่อยว่างไว้เพื่อใช้ข้อความมาตรฐาน</span>
              </label>
              <textarea
                name="slipApprovedTemplate"
                rows={4}
                value={slipApprovedTemplate}
                onChange={(e) => setSlipApprovedTemplate(e.target.value)}
                placeholder={"✅ ลูกค้า {customerName} จ่ายแล้ว สลิปตรง\nยอดชำระ: {amount}\nสินค้า: {productName}\nผลตรวจ: {verifyDetail}\nดูออเดอร์: {adminUrl}"}
                className="field !min-h-[5.5rem] text-xs font-mono"
              />
            </div>

            <div>
              <label className="t-label mb-1.5 flex flex-wrap items-center justify-between gap-1 text-muted">
                <span className="font-semibold text-[#66545A]">2. ข้อความเมื่อลูกค้าแนบสลิปใหม่ / รอตรวจ (Slip Uploaded)</span>
                <span className="text-[11px] text-[#D45879]">ปล่อยว่างไว้เพื่อใช้ข้อความมาตรฐาน</span>
              </label>
              <textarea
                name="slipPendingTemplate"
                rows={3}
                value={slipPendingTemplate}
                onChange={(e) => setSlipPendingTemplate(e.target.value)}
                placeholder={"💸 ลูกค้า {customerName} แนบสลิปโอนเงินแล้ว #{orderCode}\nยอดชำระ: {amount}\nสินค้า: {productName}\nตรวจสลิป: {adminUrl}"}
                className="field !min-h-[4.5rem] text-xs font-mono"
              />
            </div>

            <div>
              <label className="t-label mb-1.5 flex flex-wrap items-center justify-between gap-1 text-muted">
                <span className="font-semibold text-[#66545A]">3. ข้อความเมื่อมีออเดอร์ใหม่ (New Order)</span>
                <span className="text-[11px] text-[#D45879]">ปล่อยว่างไว้เพื่อใช้ข้อความมาตรฐาน</span>
              </label>
              <textarea
                name="newOrderTemplate"
                rows={3}
                value={newOrderTemplate}
                onChange={(e) => setNewOrderTemplate(e.target.value)}
                placeholder={"🌸 มีออเดอร์ใหม่! #{orderCode}\nสินค้า: {productName}\nยอดชำระ: {totalPrice}\nลูกค้า: {customerName}\nดูออเดอร์: {adminUrl}"}
                className="field !min-h-[4.5rem] text-xs font-mono"
              />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#F4CBD4] bg-[#FFFAFA] p-5 sm:p-6 text-xs text-[#66545A] shadow-xs space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F8DDE3] pb-3">
            <span className="font-bold text-[#D45879] sm:text-sm flex items-center gap-1.5">
              <span>📌</span> วิธีนำค่าจาก LINE มาใส่ด้วยตัวเอง (ทำตามทีละขั้นได้เลยค่ะ)
            </span>
            <a
              href="https://developers.line.biz/console/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#D45879] hover:underline"
            >
              <span>เปิด LINE Developers</span>
              <span aria-hidden="true">↗</span>
            </a>
          </div>

          <ol className="space-y-2.5 leading-relaxed text-[#66545A]">
            <li className="flex items-start gap-2">
              <span className="font-bold text-[#D45879] shrink-0">1.</span>
              <span>
                เข้าเว็บ{" "}
                <a
                  href="https://manager.line.biz/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#D45879] underline underline-offset-2"
                >
                  LINE Official Account Manager
                </a>{" "}
                ของร้าน (@742rtrqe) → ไปที่ <strong>ตั้งค่า (Settings)</strong> → เมนู <strong>Messaging API</strong> → กด <strong>เปิดใช้งาน Messaging API</strong> (หากเปิดไว้แล้วข้ามขั้นนี้ได้เลยค่ะ)
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-[#D45879] shrink-0">2.</span>
              <span>
                เข้าเว็บ{" "}
                <a
                  href="https://developers.line.biz/console/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-[#D45879] underline underline-offset-2"
                >
                  LINE Developers Console
                </a>{" "}
                คลิกเลือก Provider และ Channel ของร้าน
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-[#D45879] shrink-0">3.</span>
              <span>
                <strong>วิธีเอา LINE Admin User ID:</strong> ดูที่แท็บ <strong>Basic settings</strong> เลื่อนลงมาล่างสุดที่หัวข้อ <strong>Your user ID</strong> จะเห็นรหัสที่ขึ้นต้นด้วยตัว U... (เช่น U89a1b2c3...) คัดลอกมาวางในช่องที่ 2 ด้านบน (อย่าลืมใช้ไลน์ส่วนตัวของแอดมินแอดเพื่อนกับ LINE ร้าน @742rtrqe ด้วยนะคะ)
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-[#D45879] shrink-0">4.</span>
              <span>
                <strong>วิธีเอา Channel Access Token:</strong> ไปที่แท็บ <strong>Messaging API</strong> เลื่อนลงมาล่างสุดที่หัวข้อ <strong>Channel access token (long-lived)</strong> กดปุ่ม <strong>Issue</strong> แล้วคัดลอกรหัสยาว ๆ มาวางในช่องที่ 1 ด้านบน
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-bold text-[#D45879] shrink-0">5.</span>
              <span>
                กดปุ่ม <strong>&ldquo;บันทึกการตั้งค่า LINE&rdquo;</strong> หรือปุ่ม <strong>&ldquo;🔔 ทดสอบส่งข้อความเข้า LINE&rdquo;</strong> ระบบจะบันทึกค่าและยิงข้อความทดสอบเข้าแชต LINE ของแอดมินทันทีค่ะ ♡
              </span>
            </li>
          </ol>

          <div className="mt-4 pt-3.5 border-t border-dashed border-[#F4CBD4] text-[11px] leading-relaxed text-[#8D6874]">
            <span className="font-semibold text-[#66545A]">💡 ทางเลือกสำหรับนักพัฒนา (CLI):</span> หากต้องการตั้งผ่าน Cloudflare Secret โดยตรง สามารถรันคำสั่ง{" "}
            <code className="rounded bg-[#FCECEF] px-1.5 py-0.5 font-mono text-[10.5px] text-[#66545A]">
              npx wrangler secret put LINE_CHANNEL_ACCESS_TOKEN
            </code>{" "}
            และ{" "}
            <code className="rounded bg-[#FCECEF] px-1.5 py-0.5 font-mono text-[10.5px] text-[#66545A]">
              npx wrangler secret put LINE_ADMIN_USER_ID
            </code>{" "}
            ในเทอร์มินัลได้เช่นกันค่ะ
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <button
            type="button"
            disabled={testingLine}
            onClick={() => {
              setLineTestState(null);
              startTestTransition(async () => {
                const res = await testLineNotifyAction();
                setLineTestState(res);
              });
            }}
            className="btn btn-ghost text-xs"
          >
            {testingLine ? "กำลังส่งข้อความทดสอบ..." : "🔔 ทดสอบส่งข้อความเข้า LINE"}
          </button>
          <SubmitButton label="บันทึกการตั้งค่า LINE" />
        </div>
      </form>

      {/* Slip Verification Settings (Built-in MiniQR + Optional SlipOK / EasySlip) */}
      <form id="slip-verify" action={slipVerifyAction} className="space-y-6 rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="t-headline text-xl">ระบบตรวจสลิปโอนเงินอัตโนมัติ (กันสลิปปลอม / สลิปซ้ำ)</h2>
            <p className="mt-1 text-sm text-muted">
              ระบบตรวจ QR ธนาคาร (BOT MiniQR CRC16) และป้องกันการใช้รูป/เลขอ้างอิงซ้ำทำงานฟรีตลอดเวลา หรือเชื่อม SlipOK / EasySlip เพื่อเช็กยอดตรงบัญชีธนาคารจริง
            </p>
          </div>
          <span className="rounded-full bg-[#FCECEF] px-3 py-1 text-xs font-semibold text-[#66545A]">
            {slipProvider === "none" ? "ตรวจ QR ในตัว (ฟรี) ✓" : `เชื่อมต่อ ${slipProvider.toUpperCase()} ✓`}
          </span>
        </div>

        <StatusBanner state={slipVerifyState} />

        <input
          type="hidden"
          name="apiKey"
          value={slipApiKeyInput.trim() ? slipApiKeyInput.trim() : slipVerifySummary.hasApiKey ? "__KEEP__" : ""}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="t-label mb-1.5 block text-muted">โหมดการตรวจสลิป</label>
            <select
              name="provider"
              value={slipProvider}
              onChange={(e) => {
                const val = e.target.value as "none" | "slip2go" | "slipok" | "easyslip";
                setSlipProvider(val);
                if (val === "slip2go") {
                  setSlipAutoApprove(true);
                }
              }}
              className="field text-xs"
            >
              <option value="none">ตรวจ QR ธนาคาร (BOT MiniQR) + กันสลิปซ้ำในตัว (ฟรี ไม่ใช้ API)</option>
              <option value="slip2go">Slip2Go API — ตรวจยอดจริง &amp; สลิปธนาคารอัตโนมัติ (แนะนำ)</option>
              <option value="slipok">SlipOK API — ตรวจยอดจริงและชื่อบัญชีรับโอนจากธนาคาร</option>
              <option value="easyslip">EasySlip API — ตรวจยอดจริงและชื่อบัญชีรับโอนจากธนาคาร</option>
            </select>
          </div>

          {slipProvider === "slipok" ? (
            <div>
              <label className="t-label mb-1.5 block text-muted">SlipOK Branch ID *</label>
              <input
                name="branchId"
                defaultValue={slipVerifySummary.branchId}
                placeholder="เช่น 12345 (ดูได้จากแดชบอร์ด SlipOK)"
                className="field text-xs"
              />
            </div>
          ) : (
            <input type="hidden" name="branchId" value={slipVerifySummary.branchId} />
          )}

          <input type="hidden" name="apiUrl" value={slipVerifySummary.apiUrl || "https://api.slip2go.com"} />
        </div>

        {slipProvider === "slip2go" ? (
          <div className="rounded-xl border border-[#F8DDE3] bg-[#FFF5F7] p-3.5 text-xs text-[#8D6874] space-y-1.5">
            <p className="font-semibold text-[#66545A]">📌 วิธีเอา API Secret Key จาก Slip2Go:</p>
            <p>1. เข้าเว็บไซต์ <a href="https://app.slip2go.com" target="_blank" rel="noreferrer" className="underline font-medium text-[#D9889B]">app.slip2go.com</a> แล้วเข้าสู่ระบบหรือสมัครสมาชิก</p>
            <p>2. ไปที่เมนู <strong>API Connect</strong> แล้วกดคัดลอก <strong>API Secret Key</strong></p>
            <p>3. นำมากรอกในช่องด้านล่าง แล้วกด &quot;บันทึกการตั้งค่าตรวจสลิป&quot; ได้ทันทีค่ะ</p>
          </div>
        ) : null}

        {slipProvider !== "none" ? (
          <div className="space-y-4">
            <div>
              <label className="t-label mb-1.5 block text-muted">
                {slipProvider === "slip2go"
                  ? "Slip2Go API Secret Key (Bearer)"
                  : slipProvider === "slipok"
                    ? "SlipOK API Key (x-authorization)"
                    : "EasySlip Access Token (Bearer)"}{" "}
                {slipVerifySummary.hasApiKey ? "· บันทึกไว้แล้ว" : ""}
              </label>
              <input
                type="password"
                value={slipApiKeyInput}
                onChange={(e) => setSlipApiKeyInput(e.target.value)}
                autoComplete="off"
                placeholder={
                  slipVerifySummary.hasApiKey
                    ? "บันทึกคีย์ไว้แล้ว (ปล่อยว่างเพื่อใช้ค่าเดิม หรือวางคีย์ใหม่)"
                    : "วาง API Key จากแดชบอร์ดผู้ให้บริการ"
                }
                className="field text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-5 text-sm">
              <label className="flex cursor-pointer items-center gap-2 font-medium text-ink">
                <input
                  type="checkbox"
                  name="strictAccountMatch"
                  checked={slipStrictAccount}
                  onChange={(e) => setSlipStrictAccount(e.target.checked)}
                  className="size-4 accent-[#D99CAC]"
                />
                บังคับตรวจชื่อ/เลขบัญชีปลายทางให้ตรงกับร้าน
              </label>
              <label className="flex cursor-pointer items-center gap-2 font-medium text-ink">
                <input
                  type="checkbox"
                  name="autoApproveMatched"
                  checked={slipAutoApprove}
                  onChange={(e) => setSlipAutoApprove(e.target.checked)}
                  className="size-4 accent-[#D99CAC]"
                />
                อนุมัติสลิป &amp; ยืนยันยอดออเดอร์ให้อัตโนมัติเมื่อธนาคารยืนยันตรงทุกเงื่อนไข
              </label>
            </div>
          </div>
        ) : null}

        <div className="flex justify-end border-t border-line pt-4">
          <SubmitButton label="บันทึกการตั้งค่าตรวจสลิป" />
        </div>
      </form>

      {/* Security: Change Password */}
      <div className="grid gap-8 lg:grid-cols-2">
        <form action={pwAction} className="space-y-4 rounded-2xl border border-line bg-surface p-6">
          <h2 className="t-headline text-lg">เปลี่ยนรหัสผ่านผู้ดูแล</h2>
          <StatusBanner state={pwState} />
          <div>
            <label className="t-label mb-1 block text-muted">รหัสผ่านปัจจุบัน *</label>
            <input name="currentPassword" type="password" required className="field" />
          </div>
          <div>
            <label className="t-label mb-1 block text-muted">รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร) *</label>
            <input name="newPassword" type="password" required minLength={8} className="field" />
          </div>
          <div>
            <label className="t-label mb-1 block text-muted">ยืนยันรหัสผ่านใหม่ *</label>
            <input name="confirmPassword" type="password" required minLength={8} className="field" />
          </div>
          <SubmitButton label="อัปเดตรหัสผ่าน" />
        </form>

        {userRole === "owner" ? (
          <form action={addAdminAction} className="space-y-4 rounded-2xl border border-line bg-surface p-6">
            <h2 className="t-headline text-lg">เพิ่มผู้ดูแลระบบ (เฉพาะ Owner)</h2>
            <StatusBanner state={addAdminState} />
            <div>
              <label className="t-label mb-1 block text-muted">ชื่อผู้ดูแล *</label>
              <input name="name" required className="field" />
            </div>
            <div>
              <label className="t-label mb-1 block text-muted">อีเมล *</label>
              <input name="email" type="email" required className="field" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="t-label mb-1 block text-muted">รหัสผ่าน *</label>
                <input name="password" type="password" required minLength={8} className="field" />
              </div>
              <div>
                <label className="t-label mb-1 block text-muted">สิทธิ์</label>
                <select name="role" className="field" defaultValue="editor">
                  <option value="editor">Editor (จัดการเนื้อหา)</option>
                  <option value="owner">Owner (สิทธิ์เต็ม)</option>
                </select>
              </div>
            </div>
            <SubmitButton label="สร้างบัญชีผู้ดูแล" />
          </form>
        ) : null}
      </div>
    </div>
  );
}
