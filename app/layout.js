import "./globals.css";

export const metadata = {
  title: "Lead Inbox",
  description: "Piesakies bezmaksas konsultācijai",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({ children }) {
  return (
    <html lang="lv">
      <body className="min-h-screen bg-white text-neutral-900 antialiased">{children}</body>
    </html>
  );
}
