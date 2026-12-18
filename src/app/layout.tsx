import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { NammaShopProvider } from "@/context/nammashop-context";
import { AuthProvider } from "@/context/auth-context";
import { AppShell } from "@/components/app-shell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NammaShop · Local & Business Provisions Platform",
  description:
    "Connect local buyers, households, and businesses with trusted local grocery and provision shops.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full">
        <AuthProvider>
          <NammaShopProvider>
            <AppShell>{children}</AppShell>
          </NammaShopProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
