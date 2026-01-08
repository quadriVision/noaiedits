import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "NoAIEdits - Prevent AI Image Editing on Twitter",
  description: `Convert your images to GIFs to avoid AI editing using "Edit Images" on Twitter.`,
  keywords: ["converter", "png to gif", "jpeg to gif", "webp to gif", "twitter", "grok", "noaiedits", "edit images remover", "ai removal", "remove edit image"],
  creator: "quadVision",
  authors: [{ name: "quadVision", url: "https://quadvision.eu" }],
  openGraph: {
    title: "NoAIEdits - Prevent AI Image Editing on Twitter",
    description: `Convert your images to GIFs to avoid AI editing using "Edit Images" on Twitter.`,
    url: "https://noaiedits.quadvision.eu",
    siteName: "NoAIEdits",
    images: [
      {
        url: "https://noaiedits.quadvision.eu/xd.png",
        width: 1200,
        height: 630,
        alt: "NoAIEdits Open Graph Image",
      },
    ],
    locale: "en-US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "NoAIEdits - Prevent AI Image Editing on Twitter",
    description: `Convert your images to GIFs to avoid AI editing using "Edit Images" on Twitter.`,
    images: ["https://noaiedits.quadvision.eu/xd.png"],
    creator: "@quadVisionIO",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <head>
        <link rel="shortcut icon" href="favicon.ico" type="image/x-icon" />
      </head>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        {children}
      </body>
    </html>
  );
}
