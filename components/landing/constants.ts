import { Home, Utensils, Waves, Wrench, Building2, CreditCard, TrendingUp, Zap, Heart, Key, Users } from 'lucide-react';

/** Icons and color styling for the four core services, in display order. */
export const SERVICE_VISUALS = [
  {
    icon: Home,
    color: 'from-blue-500/20 to-blue-500/0',
    iconBg: 'bg-blue-50 dark:bg-blue-950',
    iconColor: 'text-blue-600 dark:text-blue-400',
  },
  {
    icon: Utensils,
    color: 'from-orange-500/20 to-orange-500/0',
    iconBg: 'bg-orange-50 dark:bg-orange-950',
    iconColor: 'text-orange-600 dark:text-orange-400',
  },
  {
    icon: Waves,
    color: 'from-cyan-500/20 to-cyan-500/0',
    iconBg: 'bg-cyan-50 dark:bg-cyan-950',
    iconColor: 'text-cyan-600 dark:text-cyan-400',
  },
  {
    icon: Wrench,
    color: 'from-indigo-500/20 to-indigo-500/0',
    iconBg: 'bg-indigo-50 dark:bg-indigo-950',
    iconColor: 'text-indigo-600 dark:text-indigo-400',
  },
];

export const INSTITUTIONAL_ICONS = [Building2, CreditCard, TrendingUp];
export const DINING_ICONS = [Zap, CreditCard, Heart];
export const RESIDENT_ICONS = [Key, Wrench, Users];

/** Footer groups keep their order; only the link labels are translated. */
export const FOOTER_GROUP_COUNT = 4;
export const FOOTER_LINKS_PER_GROUP = 4;

export const ANIMATION_VARIANTS = {
  fadeInUp: {
    hidden: { opacity: 0, y: 30 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.8 },
    },
  },
  staggerContainer: {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2,
      },
    },
  },
} as const;
