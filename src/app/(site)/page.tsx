import type { Metadata } from "next";
import Link from "next/link";
import { FeaturedBento } from "@/components/site/FeaturedBento";
import { HomeVideoShowcase } from "@/components/site/HomeVideoShowcase";
import { Reveal } from "@/components/site/Reveal";
import { Arrow, EmptyState, SectionLabel } from "@/components/site/ui";
import {
  getContactChannels,
  getPublishedGroups,
  getPublishedReviews,
  getPublishedWorks,
  getSettings,
  getVisibleAnnouncements,
  summarizeReviews,
} from "@/lib/data";
import { ANNOUNCEMENT_KIND, formatThaiDate } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "" }, // falls back to root default title
};

export default async function HomePage() {
  const [settings, featured, allWorks, reviews, groups, channels, announcements] = await Promise.all([
    getSettings(),
    getPublishedWorks({ featuredOnly: true, limit: 5 }),
    getPublishedWorks(),
    getPublishedReviews(),
    getPublishedGroups(),
    getContactChannels(),
    getVisibleAnnouncements(6),
  ]);

  const reviewStats = summarizeReviews(reviews);
  const showcaseWorks = featured.length ? featured : allWorks.slice(0, 5);

  const cards = settings.homeCategoryCards ?? {};

  const categoryNav = [
    {
      no: "01",
      href: "/payment",
      title: cards.payment?.title?.trim() || "ช่องทางชำระเงิน",
      en: "Payment & Rules",
      desc: cards.payment?.desc?.trim() || "ข้อมูลเลขบัญชีธนาคาร กติกาการโอนเงิน และระบบแนบสลิปตรวจสอบอัตโนมัติ",
      count: "พร้อมโอน",
      accent: true,
    },
    {
      no: "02",
      href: "/credit",
      title: cards.credit?.title?.trim() || "เครดิต",
      en: "Customer Reviews",
      desc: cards.credit?.desc?.trim() || "เครดิตรีวิวและเสียงตอบรับจากลูกค้าจริง พร้อมคะแนนความพึงพอใจ",
      count: `★ ${reviewStats.averageLabel} · ${reviewStats.total} รีวิว`,
      accent: false,
    },
    {
      no: "03",
      href: "/works",
      title: cards.works?.title?.trim() || "ตัวอย่างงาน",
      en: "Work Showcase",
      desc: cards.works?.desc?.trim() || "แกลเลอรีผลงานตัดต่อวิดีโอ แต่งภาพ กราฟิก พร้อมรายละเอียด",
      count: `${allWorks.length} ผลงาน`,
      accent: true,
    },
    {
      no: "04",
      href: "/groups",
      title: cards.groups?.title?.trim() || "ตัวอย่างกลุ่ม",
      en: "Group Showcase",
      desc: cards.groups?.desc?.trim() || "ภาพตัวอย่างกลุ่มแอปพรีเมียม Netflix, Disney+, แอปตัดต่อ คลิกดูป้อปอัพและลิงก์ Google Drive",
      count: `${groups.length} กลุ่ม`,
      accent: false,
    },
    {
      no: "05",
      href: "/contact",
      title: cards.contact?.title?.trim() || "Contact",
      en: "Direct Channels",
      desc: cards.contact?.desc?.trim() || "ช่องทางติดต่อ LINE, Facebook และโซเชียลทางการของร้าน",
      count: `${channels.length} ช่องทาง`,
      accent: false,
    },
  ];

  const pinned = announcements.filter((a) => a.isPinned);
  const regularAnnouncements = announcements.filter((a) => !a.isPinned);

  return (
    <div className="overflow-x-clip">
      {/* ============================================================ */}
      {/* CATEGORY NAVIGATION — Editorial Directory                    */}
      {/* ============================================================ */}
      <section id="explore" className="container-x pb-16 md:pb-24">
        <Reveal>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <SectionLabel no="01">Category Navigation</SectionLabel>
              <h2 className="t-headline mt-4 text-2xl text-[#66545A] sm:text-3xl">
                {settings.homeCategoriesTitle || "เลือกสำรวจตามหมวดหมู่"}
              </h2>
            </div>
            <p className="t-label text-[#A18C91]">5 หมวดหลักของร้าน</p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-12">
            {categoryNav.map((item, idx) => {
              const span =
                idx === 0
                  ? "md:col-span-7"
                  : idx === 1
                    ? "md:col-span-5"
                    : "md:col-span-4";
              const isSoftPink = item.accent || idx === 3;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`group relative flex min-h-[13.5rem] flex-col justify-between overflow-hidden rounded-2xl border p-6 shadow-[0_12px_30px_-16px_rgba(161,140,145,0.22)] transition-all duration-500 ease-expo hover:-translate-y-1 hover:shadow-[0_18px_38px_-16px_rgba(161,140,145,0.34)] sm:p-7 ${span} ${
                    isSoftPink
                      ? "border-[#F4CBD4] bg-[#FCECEF] text-[#66545A]"
                      : "border-[#F8DDE3] bg-white text-[#66545A] hover:border-[#F4CBD4]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="t-label text-[#A18C91]">
                      ({item.no}) {item.en}
                    </span>
                    <span
                      className={`t-label rounded-full border border-[#F4CBD4] px-3 py-1 text-[#66545A] ${
                        isSoftPink ? "bg-white" : "bg-[#FCECEF]"
                      }`}
                    >
                      {item.count}
                    </span>
                  </div>

                  <div className="mt-8 flex items-end justify-between gap-4">
                    <div>
                      <h3 className="t-headline text-2xl text-[#66545A] sm:text-3xl">{item.title}</h3>
                      <p className="mt-1.5 max-w-md text-sm text-[#A18C91]">
                        {item.desc}
                      </p>
                    </div>
                    <span className="grid size-11 shrink-0 place-items-center rounded-full border border-[#F4CBD4] bg-white text-[#66545A] transition-all duration-300 group-hover:rotate-[-45deg] group-hover:bg-[#F8DDE3]">
                      →
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </Reveal>
      </section>

      {/* ============================================================ */}
      {/* VIDEO SHOWCASE — Home Sample Videos                          */}
      {/* ============================================================ */}
      {settings.homeVideos.length > 0 ? (
        <section id="videos" className="rule container-x py-16 md:py-24">
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <SectionLabel no="02">Video Showcase</SectionLabel>
                <h2 className="t-headline mt-4 text-2xl text-[#66545A] sm:text-3xl">
                  {settings.homeVideosTitle || "ตัวอย่างวิดีโอจากทางร้าน"}
                </h2>
              </div>
              <Link href="/works" className="btn btn-ghost">
                <span>ดูตัวอย่างงานทั้งหมด</span>
                <Arrow className="btn-arrow size-4" />
              </Link>
            </div>

            <HomeVideoShowcase videos={settings.homeVideos} />
          </Reveal>
        </section>
      ) : null}

      {/* ============================================================ */}
      {/* FEATURED SHOWCASE — Bento Gallery + Lightbox                 */}
      {/* ============================================================ */}
      <section className="rule container-x py-16 md:py-24">
        <Reveal>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <SectionLabel no={settings.homeVideos.length > 0 ? "03" : "02"}>Featured Showcase</SectionLabel>
              <h2 className="t-headline mt-4 text-2xl text-[#66545A] sm:text-3xl">
                {settings.homeWorksTitle || "ผลงานคัดสรรจากทางร้าน"}
              </h2>
            </div>
            <Link href="/works" className="btn btn-ghost">
              <span>ดูตัวอย่างงานทั้งหมด</span>
              <Arrow className="btn-arrow size-4" />
            </Link>
          </div>

          <FeaturedBento works={showcaseWorks} />
        </Reveal>
      </section>

      {/* ============================================================ */}
      {/* ANNOUNCEMENTS — Editorial Bulletin                           */}
      {/* ============================================================ */}
      <section id="announcements" className="rule container-x py-16 md:py-24">
        <Reveal>
          <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
            <div>
              <SectionLabel no={settings.homeVideos.length > 0 ? "04" : "03"}>Announcements</SectionLabel>
              <h2 className="t-headline mt-4 text-2xl text-[#66545A] sm:text-3xl">
                {settings.homeAnnouncementsTitle || "ประกาศ & โปรโมชันล่าสุด"}
              </h2>
            </div>
            <Link href="/contact" className="link-u text-sm font-medium text-[#66545A]">
              สอบถามเพิ่มเติมกับทางร้าน →
            </Link>
          </div>

          {announcements.length === 0 ? (
            <EmptyState
              title="ยังไม่มีประกาศในขณะนี้"
              body="ประกาศข่าวสาร โปรโมชัน หรือแจ้งเวลาทำการพิเศษจากระบบหลังบ้านจะแสดงที่นี่โดยอัตโนมัติ"
            />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              {pinned.length > 0 ? (
                <div className="space-y-4 lg:col-span-5">
                  {pinned.map((a) => (
                    <article
                      key={a.id}
                      className="rounded-2xl border border-[#F4CBD4] bg-[#FCECEF] p-7 text-[#66545A] shadow-[0_12px_30px_-16px_rgba(161,140,145,0.26)] sm:p-8"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="t-label rounded-full border border-[#F4CBD4] bg-white px-3 py-1 text-[#66545A]">
                          ปักหมุด · {ANNOUNCEMENT_KIND[a.kind] ?? a.kind}
                        </span>
                        <time className="t-num text-xs text-[#A18C91]">
                          {formatThaiDate(a.startsAt ?? a.createdAt)}
                        </time>
                      </div>
                      <h3 className="t-headline mt-5 text-2xl text-[#66545A] sm:text-3xl">{a.title}</h3>
                      {a.body ? <p className="prose-shop mt-3 text-sm text-[#66545A]/85 sm:text-base">{a.body}</p> : null}
                      {a.endsAt ? (
                        <p className="t-label mt-5 border-t border-[#F4CBD4] pt-4 text-[#A18C91]">
                          แสดงถึง {formatThaiDate(a.endsAt, true)}
                        </p>
                      ) : null}
                    </article>
                  ))}
                </div>
              ) : null}

              <div className={pinned.length > 0 ? "lg:col-span-7" : "lg:col-span-12"}>
                <div className="border-t border-[#F4CBD4]">
                  {(pinned.length > 0 && regularAnnouncements.length === 0 ? pinned : regularAnnouncements).map((a) => (
                    <article
                      key={`row-${a.id}`}
                      className="grid gap-3 border-b border-[#F8DDE3] py-6 sm:grid-cols-12 sm:items-baseline"
                    >
                      <div className="flex items-center gap-2 sm:col-span-3">
                        <span className="size-1.5 rounded-full bg-[#D99CAC]" />
                        <span className="t-label text-[#A18C91]">{ANNOUNCEMENT_KIND[a.kind] ?? a.kind}</span>
                      </div>
                      <div className="sm:col-span-6">
                        <h3 className="t-headline text-xl text-[#66545A]">{a.title}</h3>
                        {a.body ? <p className="prose-shop mt-1.5 text-sm text-[#A18C91]">{a.body}</p> : null}
                      </div>
                      <div className="t-num text-xs text-[#A18C91] sm:col-span-3 sm:text-right">
                        {formatThaiDate(a.startsAt ?? a.createdAt)}
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </div>
          )}
        </Reveal>
      </section>
    </div>
  );
}
