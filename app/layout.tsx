import type { Metadata } from "next";
import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google";
import "./globals.css";
import { ActiveWorkoutBar } from "@/app/components/mobile/ActiveWorkoutBar";
import BottomNav from "@/app/components/mobile/BottomNav";
import { DemoBanner } from "@/app/components/shared/DemoBanner";
import { ThemeSync } from "@/app/components/shared/ThemeToggle";
import { isPhone } from "@/lib/device";
import { getLibrarySetup } from "@/lib/home";

const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-ibm-plex-sans",
  subsets: ["latin"],
});

const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "gymskii",
  description: "A strength-training tracker with your Fitbit data and an AI coach.",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  // Off a phone, home is the web dashboard, which has its own navbar.
  const hideOnHome = !(await isPhone());
  const setup = await getLibrarySetup();

  return (
    <html
      lang="en"
      className={`${ibmPlexSans.variable} ${ibmPlexMono.variable} h-full antialiased`}
      data-theme="dark"
      suppressHydrationWarning
    >
      <head>
        {/* Applies the saved theme before first paint, so light mode doesn't flash dark. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem("theme");if(t)document.documentElement.setAttribute("data-theme",t)}catch(e){}})()`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeSync />
        <DemoBanner />
        {/* pb clears the fixed BottomNav, which only exists below md */}
        <main className="flex-1 pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
          {children}
          <ActiveWorkoutBar hideOnHome={hideOnHome} />
        </main>
        <BottomNav hideOnHome={hideOnHome} setup={setup} />
      </body>
    </html>
  );
}
