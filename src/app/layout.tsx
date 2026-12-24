import type { Metadata } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import './globals.css';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['vietnamese', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
});

export const metadata: Metadata = {
  title: 'Quản lý Shop Vòng Tay Handmade',
  description: 'Hệ thống quản lý nội bộ nguyên vật liệu, giá vốn, đơn hàng và lời lỗ.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="min-h-screen bg-[#fafaf8] text-stone-900 antialiased font-sans">
        {children}
      </body>
    </html>
  );
}
