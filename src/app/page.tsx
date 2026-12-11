import { HeroSlot } from "@/components/HeroSlot";
import { FindYourGear } from "@/components/sections/FindYourGear";
import { RacquetRailSection } from "@/components/sections/RacquetRailSection";
import { CarbonAnatomySection } from "@/components/sections/CarbonAnatomySection";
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

      {/* S3 — Carbon Anatomy Interactive Breakdown */}
      <CarbonAnatomySection />

      {/* S4 — Shoe Rail (white) */}
      <ShoeRailSection />

      {/* S5 — Kit Bags and Apparel (white) */}
      <BagsAndApparel />

      {/* S6 — Accessories Line (white, 300vw horizontal pinned scroll) */}
      <AccessoriesLine />
    </>
  );
}
