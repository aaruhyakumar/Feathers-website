import { HeroSlot } from "@/components/HeroSlot";
import { FindYourGear } from "@/components/sections/FindYourGear";
import { RacquetRailSection } from "@/components/sections/RacquetRailSection";
import { ShoeRailSection } from "@/components/sections/ShoeRailSection";
import { BagsAndApparel } from "@/components/sections/BagsAndApparel";
import { AccessoriesLine } from "@/components/sections/AccessoriesLine";

export default function HomePage() {
  return (
    <>
      {/* Replaceable Hero Slot (450vh pin, #FFFFFF) */}
      <HeroSlot />

      {/* S1 — Find Your Gear (white) */}
      <FindYourGear />

      {/* S2 — Racquet Rail (black) */}
      <RacquetRailSection />

      {/* S3 — Anatomy of a Racquet Slot (Milestone 5) */}
      <section
        id="anatomy-slot"
        data-theme="dark"
        className="w-full bg-black text-white section-y border-t border-white"
      >
        <div className="site-container grid grid-cols-12 gap-6 items-end">
          <div className="col-span-12 lg:col-span-8">
            <span className="type-label block mb-6">
              MILESTONE 05 SLOT · S3 ANATOMY (500VH PIN)
            </span>
            <h2 className="type-display text-white">CARBON ANATOMY</h2>
          </div>
          <div className="col-span-12 lg:col-span-4">
            <p className="type-body text-white">
              Pinned 500vh exploded-frame racquet showcase arrives in Milestone
              5.
            </p>
          </div>
        </div>
      </section>

      {/* S4 — Shoe Rail (white) */}
      <ShoeRailSection />

      {/* S5 — Kit Bags and Apparel (white) */}
      <BagsAndApparel />

      {/* S6 — Accessories Line (white, 300vw horizontal pinned scroll) */}
      <AccessoriesLine />
    </>
  );
}
