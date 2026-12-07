import type { Metadata } from 'next';

/** Oturum gerektiren tüm sayfalar arama motorlarına kapalıdır. */
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return children;
}
