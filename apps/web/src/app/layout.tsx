import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'ShiftQuota — Multi-Way Shift Swap & F-1 Compliance Engine',
  description:
    'Replaces the manual UB Campus Dining UKG Pro + WhatsApp loop with instant 1-way eligible pickups, 2-way/3-way trade cycles, and transactional F-1 20h/week enforcement.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
