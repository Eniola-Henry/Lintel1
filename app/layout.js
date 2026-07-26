import "./globals.css";

export const metadata = {
  title: "Lintel",
  description: "AI Design Review Copilot",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}