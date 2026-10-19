import { IBM_Plex_Sans, IBM_Plex_Mono } from "next/font/google"

// Shared by the root layout and global-error, which renders its own <html>.
export const ibmPlexSans = IBM_Plex_Sans({
  variable: "--font-ibm-plex-sans",
  subsets: ["latin"],
})

export const ibmPlexMono = IBM_Plex_Mono({
  variable: "--font-ibm-plex-mono",
  weight: ["400", "500", "600"],
  subsets: ["latin"],
})
