import type { Metadata } from "next";
import "./analyzer-theme.css";

export const metadata: Metadata = {
  title: "Zirect Releases — Artist Release Explorer",
  description:
    "Khám phá album, EP và track của nghệ sĩ theo thời gian phát hành, kèm thông tin bản quyền © và ℗.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  );
}
