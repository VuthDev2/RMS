'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Building2, Menu, X } from 'lucide-react';
import { ThemeToggle } from '@/components/layout/theme-toggle';
import { motion, AnimatePresence, useScroll } from 'framer-motion';
import { useState } from 'react';
import { useModal } from '@/contexts/modal-context';
import { useLanguage } from '@/contexts/language-context';
import { marketingCopy } from '@/lib/i18n/marketing';
import { LanguageToggle } from '@/components/layout/language-toggle';


export const Navigation = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const { scrollYProgress: pageScroll } = useScroll();
  const { openModal } = useModal();
  const { language } = useLanguage();
  const copy = marketingCopy[language].nav;

  return (
    <>
      <motion.div 
        className="fixed top-0 left-0 right-0 h-1 bg-primary z-[60] origin-left"
        style={{ scaleX: pageScroll }}
      />

      <nav className="fixed w-full top-0 z-50 bg-background/80 backdrop-blur-xl border-b border-border/40">
        <div className="max-w-7xl mx-auto px-6 h-16 grid grid-cols-3 items-center">
          <div className="flex justify-start">
            <Link href="/" className="flex items-center gap-2 group">
              <div className="w-8 h-8 bg-primary rounded-lg flex items-center justify-center text-primary-foreground shadow-sm group-hover:scale-105 transition-transform">
                <Building2 className="w-4 h-4" />
              </div>
              <span className="font-bold text-lg tracking-tight">Dormify</span>
            </Link>
          </div>
          
          <div className="hidden md:flex justify-center items-center gap-8 text-[12px] font-bold text-muted-foreground uppercase tracking-[0.2em]">
            <Link href="/ecosystem" className="hover:text-primary transition-colors">{copy.ecosystem}</Link>
            <Link href="/institutional" className="hover:text-primary transition-colors">{copy.institutional}</Link>
            <Link href="/resident" className="hover:text-primary transition-colors">{copy.resident}</Link>
            <Link href="/#pricing" className="hover:text-primary transition-colors">{copy.pricing}</Link>
          </div>

          <div className="flex items-center justify-end gap-4">
            <ThemeToggle />
            <LanguageToggle variant="compact" />
            <Link href="/login" className="text-sm font-medium text-muted-foreground hover:text-primary hidden sm:block">{copy.login}</Link>
            <Button 
              size="sm" 
              className="rounded-full px-5 font-semibold"
              asChild
            >
              <Link href="/signup">{copy.get_started}</Link>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              aria-label={isMobileMenuOpen ? copy.close_menu : copy.open_menu}
              aria-expanded={isMobileMenuOpen}
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
            >
              {isMobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </Button>
          </div>
        </div>
      </nav>

      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-40 bg-background pt-44 px-6 md:hidden"
          >
            <div className="flex flex-col gap-6 text-md font-sans font-bold text-center">
              <Link href="/ecosystem" onClick={() => setIsMobileMenuOpen(false)}>{copy.ecosystem}</Link>
              <Link href="/institutional" onClick={() => setIsMobileMenuOpen(false)}>{copy.institutional}</Link>
              <Link href="/resident" onClick={() => setIsMobileMenuOpen(false)}>{copy.resident}</Link>
              <Link href="/#pricing" onClick={() => setIsMobileMenuOpen(false)}>{copy.pricing}</Link>
              <Link href="/login" onClick={() => setIsMobileMenuOpen(false)}>{copy.login}</Link>
              <Button 
                className="w-full rounded-full h-12"
                asChild
              >
                <Link href="/signup" onClick={() => setIsMobileMenuOpen(false)}>{copy.get_started}</Link>
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
