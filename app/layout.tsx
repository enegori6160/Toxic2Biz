import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Toxic2Biz MVP',
  description: '感情的な入力をビジネス文に整えるMVP'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body>{children}</body>
    </html>
  );
}
