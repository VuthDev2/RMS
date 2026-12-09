import {
  Home,
  Users,
  Zap,
  Receipt,
  Wallet,
  Wrench,
  BarChart3,
  Smartphone,
  Building2,
  ShieldCheck,
  CreditCard,
} from 'lucide-react';

/** Icons for the eight product modules on the landing page, in display order. */
export const FEATURE_ICONS = [Home, Users, Zap, Receipt, Wallet, Wrench, BarChart3, Smartphone];

/** Icons for the feature page summary cards. */
export const FEATURES_PAGE_ICONS = [Building2, Zap, CreditCard, Wrench];

/** Icons for the property-teams page cards. */
export const TEAM_ICONS = [Building2, ShieldCheck, BarChart3];

/** Icons for the tenant-portal page features. */
export const PORTAL_ICONS = [Receipt, Wallet, Wrench];

export const ANIMATION_VARIANTS = {
  fadeInUp: {
    hidden: { opacity: 0, y: 16 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4 },
    },
  },
  staggerContainer: {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.06,
        delayChildren: 0.1,
      },
    },
  },
} as const;
