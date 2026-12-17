import { Suspense } from 'react';
import './globals.css';
import Sidebar from '@/components/Sidebar';

export const metadata = {
  title: 'Bucket Storage — Sistem Penyimpanan Dokumen Akademik',
  description:
    'Aplikasi simulasi Bucket Storage berbasis web untuk mengelola bucket, folder, unggah file, dan pencarian dokumen akademik institusi pendidikan.',
  keywords: ['Bucket Storage', 'Cloud Computing', 'Penyimpanan Dokumen Akademik', 'Universitas Pamulang', 'Sistem Informasi'],
  openGraph: {
    title: 'Bucket Storage — Sistem Penyimpanan Dokumen Akademik',
    description: 'Kelola bucket, folder, file, dan pencarian dokumen akademik secara online.',
    type: 'website',
    locale: 'id_ID',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <body>
        <div className="shell">
          <Suspense fallback={<aside className="side" />}>
            <Sidebar />
          </Suspense>
          <main className="main">{children}</main>
        </div>
      </body>
    </html>
  );
}