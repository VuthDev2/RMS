import type { Metadata } from 'next';
import { profile } from '@/lib/portfolio/data';

export const metadata: Metadata = {
  title: `${profile.name} — ${profile.role}`,
  description: profile.subhead,
  keywords: ['portfolio', 'full-stack engineer', 'product engineer', 'Next.js', 'TypeScript'],
  openGraph: {
    title: `${profile.name} — ${profile.role}`,
    description: profile.subhead,
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: `${profile.name} — ${profile.role}`,
    description: profile.subhead,
  },
};

export default function PortfolioLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
