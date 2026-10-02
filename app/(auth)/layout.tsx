import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Sign In - Agency Management Platform",
  description: "Sign in to your agency management account",
};

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
