import "@fontsource-variable/bricolage-grotesque/wdth.css";
import "@fontsource-variable/figtree";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Shell } from "@/components/Shell";
import { AppProvider } from "@/lib/store";

export const metadata: Metadata = {
  title: "Popote",
  description: "Tes recettes d'Instagram et TikTok, rangées, avec le prix du panier.",
  manifest: "/api/manifest",
  icons: { icon: "/pwa-icon/192", apple: "/pwa-icon/180" },
  appleWebApp: { capable: true, title: "Popote", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  themeColor: "#f1eef6",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <AppProvider>
          <Shell>{children}</Shell>
        </AppProvider>
      </body>
    </html>
  );
}
