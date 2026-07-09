import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/theme-provider";
import { ResultsProvider } from "@/lib/results-store";

export const metadata: Metadata = {
  title: "LLM Benchmark Dashboard",
  description: "Performance evaluation of open-source LLMs on consumer hardware",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen font-sans antialiased">
        <ThemeProvider attribute="class" defaultTheme="dark" enableSystem disableTransitionOnChange>
          <ResultsProvider>{children}</ResultsProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
