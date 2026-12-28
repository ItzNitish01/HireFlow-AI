import type { Metadata } from 'next';
import { Providers } from '@/lib/auth-context';
import './globals.css';

export const metadata: Metadata = {
  title: 'HireFlow AI — AI-Powered Recruitment & Applicant Tracking',
  description:
    'HireFlow AI connects exceptional candidates with the right opportunities through intelligent resume analysis, semantic job matching, and streamlined recruitment workflows.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
