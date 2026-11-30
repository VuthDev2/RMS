import { Home, Utensils, Waves, Wrench, Building2, CreditCard, TrendingUp, Zap, Heart, Key, Users } from 'lucide-react';


export const STATS = [
  { label: "Housing & Rooms", value: "Built-in" },
  { label: "Billing", value: "USD & KHR" },
  { label: "Payments", value: "ABA KHQR" },
  { label: "Interface", value: "Khmer & English" },
];

export const SERVICES = [
  {
    id: '01',
    title: 'Residents Housing',
    desc: 'Secure room allocation, digital contracts, and key management.',
    icon: Home,
    color: 'from-blue-500/20 to-blue-500/0',
    iconBg: 'bg-blue-50 dark:bg-blue-950',
    iconColor: 'text-blue-600 dark:text-blue-400'
  },
  {
    id: '02',
    title: 'Dining Services',
    desc: 'Meal plan management, inventory tracking, and resident nutrition.',
    icon: Utensils,
    color: 'from-orange-500/20 to-orange-500/0',
    iconBg: 'bg-orange-50 dark:bg-orange-950',
    iconColor: 'text-orange-600 dark:text-orange-400'
  },
  {
    id: '03',
    title: 'Laundry Systems',
    desc: 'Live machine status, maintenance alerts, and automated booking.',
    icon: Waves,
    color: 'from-cyan-500/20 to-cyan-500/0',
    iconBg: 'bg-cyan-50 dark:bg-cyan-950',
    iconColor: 'text-cyan-600 dark:text-cyan-400'
  },
  {
    id: '04',
    title: 'Facility Maintenance',
    desc: 'Asset tracking, ticket priority, and professional team routing.',
    icon: Wrench,
    color: 'from-indigo-500/20 to-indigo-500/0',
    iconBg: 'bg-indigo-50 dark:bg-indigo-950',
    iconColor: 'text-indigo-600 dark:text-indigo-400'
  },
];

export const INSTITUTIONAL_FEATURES = [
  { 
    title: "Asset Tracking", 
    desc: "Monitor infrastructure health and facility status across your entire portfolio in real-time.", 
    icon: Building2 
  },
  { 
    title: "Advanced Revenue Ops", 
    desc: "Automated billing cycles, arrears management, and cash-flow reporting.", 
    icon: CreditCard 
  },
  { 
    title: "Portfolio Analytics", 
    desc: "Deep-dive insights into occupancy trends, resident satisfaction, and operational ROI.", 
    icon: TrendingUp 
  },
];

export const DINING_FEATURES = [
  { 
    icon: Zap, 
    title: "Supply Planning", 
    desc: "Demand-based supply planning built on recorded meal and inventory data." 
  },
  { 
    icon: CreditCard, 
    title: "Digital Wallet", 
    desc: "Contactless payments integrated with student IDs." 
  },
  { 
    icon: Heart, 
    title: "Health First", 
    desc: "Real-time allergen tracking for a safer environment." 
  }
];

export const RESIDENT_FEATURES = [
  { 
    title: "Digital Access Control", 
    desc: "Secure room and building entry using encrypted NFC or QR technology on any smartphone.", 
    icon: Key 
  },
  { 
    title: "Service Requests", 
    desc: "Instant maintenance ticketing with photo uploads and real-time status notifications.", 
    icon: Wrench 
  },
  { 
    title: "Social Hub & Events", 
    desc: "Integrated campus community feed to keep residents informed and engaged with local events.", 
    icon: Users 
  },
];

export const PRICING_PLANS = [
  { 
    name: "Normal", 
    price: "0", 
    desc: "Essential for a growing rental portfolio.",
    features: ["1 property", "Up to 30 rooms" ,"Up to 100 residents", "Basic analytics", "Basic Maintenance", "Basic management"],
    cta: "Start Free",
    highlighted: false
  },
  { 
    name: "Pro", 
    price: "50", 
    desc: "High-quality for whole portfolio management.",
    features: ["Up to 5 properties", " 300 limit residents", "IoT Laundry Sync", "Advanced meals management ", "Priority Support", "Revenue Ops Suite"],
    cta: "Connect",
    highlighted: true 
  },
  { 
    name: "Premium", 
    price: "80", 
    desc: "Advanced mode with premium features.",
    features: ["Unlimited properties", "Unlimited rooms and residents","IoT Laundry Sync", "Meals nutrition tracking","Dedicated Data Analyst", "Priority support", "Advanced finance system", "Audit-Ready Logs"],
    cta: "Connect",
    highlighted: false 
  }
];

export const FAQ_ITEMS = [
  { 
    q: "How does implementation work?", 
    a: "Setup is guided: create your property, add rooms and residents, then issue your first invoice." 
  },
  { 
    q: "Is resident data secure?", 
    a: "Resident data is protected with role-based access control, encrypted connections, and per-property data scoping." 
  },
  { 
    q: "Can we integrate with our SIS?", 
    a: "Dormify does not connect to a student information system; tenant and room records are managed directly in the platform." 
  }
];

export const FOOTER_LINKS = [
  {
    title: "Ecosystem",
    links: [
      { label: "Housing", href: "#" },
      { label: "Dining", href: "#" },
      { label: "Laundry", href: "#" },
      { label: "Maintenance", href: "#" },
    ]
  },
  {
    title: "Resources",
    links: [
      { label: "Documentation", href: "#" },
      { label: "API Reference", href: "#" },
      { label: "Community", href: "#" },
      { label: "Support", href: "#" },
    ]
  },
  {
    title: "Corporate",
    links: [
      { label: "About Us", href: "#" },
      { label: "Careers", href: "#" },
      { label: "Blog", href: "#" },
      { label: "Press", href: "#" },
    ]
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy Policy", href: "#" },
      { label: "Terms of Service", href: "#" },
      { label: "Cookie Policy", href: "#" },
      { label: "Compliance", href: "#" },
    ]
  }
];

export const ANIMATION_VARIANTS = {
  fadeInUp: {
    hidden: { opacity: 0, y: 30 },
    visible: { 
      opacity: 1, 
      y: 0, 
      transition: { duration: 0.8 } 
    }
  },
  staggerContainer: {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.2
      }
    }
  }
} as const;
