import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "@/contexts/auth-context";
import { ThemeProvider } from "@/components/ui/theme-provider";
import { GlobalDialogProvider } from "@/components/ui/global-dialog-provider";
import NextTopLoader from "nextjs-toploader";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Agency Management Platform",
  description: "Comprehensive agency management and CRM platform",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={inter.className} suppressHydrationWarning>
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange={false}>
          <NextTopLoader color="#A855F7" height={3} showSpinner={false} />
          <AuthProvider>
            <GlobalDialogProvider>
              {children}
            </GlobalDialogProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
