"use client";

import { usePathname } from "next/navigation";

export type StorefrontProfileCardProps = {
  shopName: string;
  heroBannerUrl?: string | null;
  logoUrl?: string | null;
  heroSubtitle?: string | null;
  worksCount: number;
  reviewAverage: string;
  groupsCount: number;
};

export function StorefrontProfileCard({
  shopName,
  heroBannerUrl,
  logoUrl,
  heroSubtitle,
  worksCount,
  reviewAverage,
  groupsCount,
}: StorefrontProfileCardProps) {
  const pathname = usePathname();

  // Hide only on payment page
  if (pathname === "/payment" || pathname?.startsWith("/payment/")) {
    return null;
  }

  return (
    <section className="container-x pt-6 pb-8 sm:pt-10 sm:pb-10">
      <div className="mx-auto max-w-[34rem]">
        <div className="overflow-hidden rounded-[28px] border border-[#F4CBD4] bg-white shadow-[0_20px_50px_-18px_rgba(161,140,145,0.35)] backdrop-blur-sm">
          {/* Top Cover Banner */}
          <div className="relative h-44 w-full overflow-hidden bg-gradient-to-r from-[#FDEBF2] via-[#FCE4EC] to-[#F8DDE3] sm:h-56">
            {heroBannerUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={heroBannerUrl}
                alt={shopName}
                className="size-full object-cover"
              />
            ) : (
              <div className="relative size-full flex items-center justify-center">
                <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/60 via-transparent to-transparent" />
                <div className="text-center">
                  <p className="text-xs font-semibold tracking-widest text-[#D99CAC] uppercase">Digital Studio</p>
                  <p className="text-xl sm:text-2xl font-bold text-[#8D6874] mt-1">{shopName}</p>
                </div>
              </div>
            )}
          </div>

          {/* Profile Avatar with Overlap & Verified Badge */}
          <div className="relative px-5 text-center">
            <div className="relative -mt-14 sm:-mt-16 inline-block">
              <div className="size-24 sm:size-28 rounded-full bg-white p-1 shadow-md ring-4 ring-[#FCE4EC]">
                {logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={logoUrl}
                    alt={shopName}
                    className="size-full rounded-full object-cover"
                  />
                ) : (
                  <div className="size-full rounded-full bg-gradient-to-br from-[#FCECEF] to-[#F8DDE3] flex items-center justify-center text-2xl font-bold text-[#8D6874]">
                    {shopName ? shopName.charAt(0) : "🌸"}
                  </div>
                )}
              </div>

              {/* Green Verified Checkmark Badge */}
              <div
                className="absolute bottom-1 right-1 sm:bottom-1.5 sm:right-1.5 size-6 sm:size-7 rounded-full bg-[#10B981] border-2 border-white flex items-center justify-center text-white shadow-sm"
                title="ร้านค้าที่ได้รับการยืนยัน"
              >
                <svg viewBox="0 0 24 24" className="size-3.5 sm:size-4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              </div>
            </div>

            {/* Shop Name with Sparkle */}
            <div className="mt-3 flex items-center justify-center gap-1.5">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#66545A]">
                {shopName}
              </h1>
              <span className="text-[#E56285] text-lg sm:text-xl animate-pulse" aria-hidden="true">✦</span>
            </div>

            {/* Welcome Description / Bio */}
            <p className="mx-auto mt-2 max-w-md pb-5 text-xs sm:text-sm text-[#7D6B71] leading-relaxed">
              {heroSubtitle ||
                "ยินดีต้อนรับสู่ร้าน สนใจบริการตัดต่อวิดีโอ แต่งภาพ และบริการดิจิทัล สามารถเลือกและสอบถามเพิ่มเติมได้นะคะ"}
            </p>

            {/* Minimal Stats Bar at the bottom of the card */}
            <div className="grid grid-cols-3 border-t border-[#F8DDE3] py-3 text-center text-xs">
              <div>
                <span className="block text-[11px] text-[#A18C91]">ผลงาน</span>
                <span className="font-bold text-[#66545A]">{worksCount} ชิ้น</span>
              </div>
              <div className="border-x border-[#F8DDE3]">
                <span className="block text-[11px] text-[#A18C91]">รีวิวเครดิต</span>
                <span className="font-bold text-[#66545A]">★ {reviewAverage}</span>
              </div>
              <div>
                <span className="block text-[11px] text-[#A18C91]">กลุ่ม &amp; Drive</span>
                <span className="font-bold text-[#66545A]">{groupsCount} กลุ่ม</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
