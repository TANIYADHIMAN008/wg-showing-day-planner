import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Showing Day Planner",
  description: "Pick the best day and time for a showing or open house in the GTA.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
