import "./globals.css";

export const metadata = {
  title: "Bezmaksas izaugsmes konsultācija",
  description: "Pastāsti par savu biznesu — piezvanīsim 15 minūšu laikā.",
};

export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0e140f",
};

export default function RootLayout({ children }) {
  return (
    <html lang="lv">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:opsz,wght@9..40,400;9..40,500;9..40,600;9..40,700;9..40,800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-screen bg-[#090909] text-slate-700 antialiased">{children}</body>
    </html>
  );
}
