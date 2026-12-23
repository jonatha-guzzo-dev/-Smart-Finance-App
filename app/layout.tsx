import type { Metadata } from "next";
import "./globals.css";
import Header from "./components/Header";
import Footer from "./components/Footer";

export const metadata: Metadata = {
  title: "Smart Finance",
  description: "Financial management and analytics dashboard",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="sf-body">
        <Header />
        <div className="sf-main-slot">{children}</div>
        <Footer />
      </body>
    </html>
  );
}
