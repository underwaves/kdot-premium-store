import { FloatingAppDock } from "@/components/site/FloatingAppDock";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { StorefrontProfileCard } from "@/components/site/StorefrontProfileCard";
import { YouTubeMusicWidget } from "@/components/site/YouTubeMusicWidget";
import {
  getContactChannels,
  getPublishedGroups,
  getPublishedReviews,
  getPublishedWorks,
  getSettings,
  getVisibleAnnouncements,
  summarizeReviews,
} from "@/lib/data";
import { mediaUrl } from "@/lib/media";
import { ANNOUNCEMENT_KIND } from "@/lib/site";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const [settings, channels, announcements, allWorks, reviews, groups] = await Promise.all([
    getSettings(),
    getContactChannels(),
    getVisibleAnnouncements(),
    getPublishedWorks(),
    getPublishedReviews(),
    getPublishedGroups(),
  ]);

  const reviewStats = summarizeReviews(reviews);
  const ticker = announcements
    .filter((a) => a.isPinned)
    .slice(0, 4)
    .map((a) => ({ title: a.title, kind: ANNOUNCEMENT_KIND[a.kind] ?? "ประกาศ" }));
  const primaryChannel = channels.find((c) => c.isPrimary && c.url) ?? channels.find((c) => c.url);

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-full focus:border focus:border-[#F4CBD4] focus:bg-[#FCECEF] focus:px-4 focus:py-2 focus:text-[#66545A]">
        ข้ามไปยังเนื้อหา
      </a>
      <SiteHeader shopName={settings.shopName} tagline={settings.tagline} logoUrl={mediaUrl(settings.logoKey)} ticker={ticker} />
      
      {/* 🌸 Storefront Profile Card — Shown on every storefront page except payment */}
      <StorefrontProfileCard
        shopName={settings.shopName}
        heroBannerUrl={mediaUrl(settings.heroBannerKey)}
        logoUrl={mediaUrl(settings.logoKey)}
        heroSubtitle={settings.heroSubtitle}
        worksCount={allWorks.length}
        reviewAverage={reviewStats.averageLabel}
        groupsCount={groups.length}
      />

      <main id="main" className="min-h-[60vh] min-w-0 pb-16 sm:pb-0">
        {children}
      </main>
      <SiteFooter settings={settings} channels={channels} />
      <YouTubeMusicWidget
        defaultUrl={settings.youtubeMusicUrl}
        defaultTitle={settings.youtubeMusicTitle}
      />
      <FloatingAppDock
        primaryContactUrl={primaryChannel?.url}
        primaryContactLabel={primaryChannel?.label}
        primaryContactHandle={primaryChannel?.handle}
      />
    </>
  );
}
