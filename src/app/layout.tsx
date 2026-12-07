import type { Metadata } from "next";
import { Geist_Mono, Inter, Inter_Tight } from "next/font/google";
import "./globals.css";
import { MotionProvider } from "@/providers/MotionProvider";
import { Header } from "@/components/Header";
import { CustomCursor } from "@/components/CustomCursor";
import { Preloader } from "@/components/Preloader";
import { PageTransition } from "@/components/PageTransition";
import { ScrollProgress } from "@/components/ScrollProgress";
import { GrainOverlay } from "@/components/GrainOverlay";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin"],
  weight: ["600", "700"],
  display: "swap",
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["500"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "FEATHERS BADMINTON — Precision Court Equipment",
  description:
    "Specialist badminton racquets, court shoes, kit bags, apparel, accessories, and tournaments.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${interTight.variable} ${inter.variable} ${geistMono.variable}`}
    >
      <body className="bg-white text-black min-h-screen">
        <MotionProvider>
          <Preloader />
          <PageTransition />
          <ScrollProgress />
          <GrainOverlay />
          <CustomCursor />
          <Header />
          <main id="main-content">{children}</main>
        </MotionProvider>
      </body>
    </html>
  );
}
