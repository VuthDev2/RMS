'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Utensils, Check, ArrowRight, Waves, Activity, Shield, User, Key, Bell } from 'lucide-react';
import { motion, useScroll } from 'framer-motion';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Navigation } from '@/components/landing/Navigation';
import { Hero } from '@/components/landing/Hero';
import { ScrollRevealText } from '@/components/landing/animations';
import {
  SERVICE_VISUALS, INSTITUTIONAL_ICONS, DINING_ICONS, RESIDENT_ICONS, ANIMATION_VARIANTS
} from '@/components/landing/constants';
import { Footer } from '@/components/landing/Footer';
import { useModal } from '@/contexts/modal-context';
import { useLanguage } from '@/contexts/language-context';
import { marketingCopy } from '@/lib/i18n/marketing';
import { PropertiesContent, FinanceContent, SettingsContent, StaffContent } from '@/components/modals/modal-contents';

const PLAN_NAMES = ['Normal', 'Pro', 'Premium'];

export default function LandingPage() {
  const { scrollYProgress: pageScroll } = useScroll();
  const { openModal } = useModal();
  const { language } = useLanguage();
  const copy = marketingCopy[language];

  const fadeInUp = ANIMATION_VARIANTS.fadeInUp;
  const staggerContainer = ANIMATION_VARIANTS.staggerContainer;

  return (
    <div className="min-h-screen bg-background text-foreground selection:bg-primary/10 selection:text-primary scroll-smooth">
      <motion.div 
        className="fixed top-0 left-0 right-0 h-1 bg-primary z-[60] origin-left"
        style={{ scaleX: pageScroll }}
      />

      <Navigation />

      <Hero />

      {/* Stats Section */}
      <section className="relative py-10 bg-muted/20 border-y border-border/50">
        <div className="max-w-4xl mx-auto px-6">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-8">
            {copy.stats.map((stat, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, y: 5 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false }}
                transition={{ delay: i * 0.05, duration: 0.4 }}
                className="text-center space-y-0.5"
              >
                <h4 className="text-xl md:text-2xl font-black tracking-tighter text-foreground">
                  {stat.value}
                </h4>
                <p className="text-[8px] font-black uppercase tracking-[0.2em] text-muted-foreground/40">
                  {stat.label}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Four Services Section */}
      <section className="relative py-32 px-6 overflow-hidden bg-background border-b border-border">
        <div className="max-w-7xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false }}
            transition={{ duration: 0.8 }}
            className="text-center mb-20 space-y-6"
          >
            <h2 className="text-5xl md:text-7xl font-bold tracking-tighter text-foreground">
              {copy.services.heading}
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto font-medium">
              {copy.services.subtitle}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {copy.services.items.map((service, idx) => {
              const visual = SERVICE_VISUALS[idx];
              return (
              <motion.div
                key={service.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false }}
                transition={{ delay: idx * 0.1, duration: 0.6 }}
              >
                <Card className="h-full p-8 hover:shadow-xl transition-all duration-300 border-border hover:border-primary/50 group cursor-pointer bg-card/50 backdrop-blur">
                  <div className={`w-16 h-16 rounded-2xl mb-6 flex items-center justify-center ${visual.iconBg} group-hover:scale-110 transition-transform`}>
                    <visual.icon className={`w-8 h-8 ${visual.iconColor}`} />
                  </div>
                  
                  <div className="space-y-3">
                    <p className="text-sm font-black text-primary uppercase tracking-widest">{`0${idx + 1}`}</p>
                    <h3 className="text-2xl font-bold tracking-tight text-foreground">{service.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{service.desc}</p>
                  </div>

                  <div className="mt-6 pt-6 border-t border-border">
                    <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary group-hover:translate-x-1 transition-all" />
                  </div>
                </Card>
              </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      <section id="institutional" className="py-32 bg-background border-t border-border">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-24 items-center">
            
            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: false, margin: "-100px" }}
              variants={staggerContainer}
              className="space-y-12"
            >
              <ScrollRevealText className="space-y-6">
                <span className="text-[10px] font-black uppercase tracking-[0.4em] text-primary">{copy.institutional.eyebrow}</span>
                <h2 className="text-5xl md:text-7xl font-bold tracking-tighter text-foreground leading-[0.95]">
                  {copy.institutional.title_a} <br />
                  <span className="text-muted-foreground/30">{copy.institutional.title_b}</span>
                </h2>
                <p className="text-lg text-muted-foreground font-medium leading-relaxed max-w-lg border-l-2 border-primary pl-6">
                  {copy.institutional.desc}
                </p>
              </ScrollRevealText>

              <div className="grid gap-8">
                {copy.institutional.features.map((item, i) => {
                  const Icon = INSTITUTIONAL_ICONS[i];
                  return (
                  <motion.div key={i} variants={fadeInUp} className="flex gap-6 group">
                    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center text-foreground group-hover:bg-primary group-hover:text-white transition-all duration-300 shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-lg font-black tracking-tight">{item.title}</h4>
                      <p className="text-sm text-muted-foreground font-medium leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                  );
                })}
              </div>

              <motion.div variants={fadeInUp}>
                <Button 
                  size="lg" 
                  className="h-14 px-8 rounded-none bg-foreground text-background font-black hover:bg-foreground/90 transition-all uppercase text-[11px] tracking-widest"
                  onClick={() => openModal({
                    id: 'audit',
                    title: copy.institutional.cta,
                    component: <PropertiesContent />,
                    size: 'xl'
                  })}
                >
                  {copy.institutional.cta}
                </Button>
              </motion.div>
            </motion.div>

            <motion.div 
              initial={{ opacity: 0, x: 50 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: false }}
              transition={{ duration: 1 }}
              className="relative"
            >
              <div className="relative aspect-[4/3] rounded-3xl overflow-hidden border border-border shadow-2xl bg-muted/30 p-4">
                <div className="w-full h-full rounded-2xl overflow-hidden border border-border bg-background relative shadow-inner">
                  <video 
                    autoPlay 
                    loop 
                    muted 
                    playsInline 
                    className="w-full h-full object-cover grayscale brightness-50"
                  >
                    <source src="/dorm-demo.mp4" type="video/mp4" />
                  </video>

                  <div className="absolute inset-0 flex items-end justify-end p-6 pointer-events-none">
                    <span className="rounded-full bg-background/80 backdrop-blur-md border border-border px-3 py-1.5 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                      {copy.institutional.preview}
                    </span>
                  </div>
                </div>
              </div>
              
              <div className="absolute -bottom-8 -right-8 bg-primary p-6 rounded-2xl shadow-2xl hidden xl:block">
                 <Shield className="text-white w-8 h-8" />
              </div>
            </motion.div>

          </div>
        </div>
      </section>

      <section className="relative py-32 flex flex-col items-center justify-center overflow-hidden bg-slate-950 border-y border-white/5">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-primary/10 via-transparent to-transparent" />
        
        <div className="max-w-7xl mx-auto px-6 text-center relative z-10 space-y-16">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false }}
            transition={{ duration: 0.8 }}
            className="space-y-6"
          >
            <h2 className="text-4xl md:text-6xl font-bold tracking-tight leading-tight text-white">
              {copy.control.title_a} <br />
              <span className="text-primary italic">{copy.control.title_b}</span>
            </h2>
            <p className="text-lg md:text-xl text-slate-400 max-w-2xl mx-auto font-medium text-balance">
              {copy.control.desc}
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 100, scale: 0.9 }}
            whileInView={{ opacity: 1, y: 0, scale: 1 }}
            viewport={{ once: false, margin: "-100px" }}
            transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
            className="relative mx-auto max-w-5xl group"
          >
            <div className="relative rounded-2xl md:rounded-[2rem] overflow-hidden border border-white/10 shadow-[0_32px_64px_-16px_rgba(0,0,0,0.6)] bg-slate-900">
              <img 
                src="/dashboard-overview.jpg" 
                alt={copy.cta.image_alt} 
                className="w-full h-auto transition-transform duration-700 group-hover:scale-[1.02]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/40 via-transparent to-transparent pointer-events-none" />
            </div>
            
            <motion.div
              animate={{ y: [0, -15, 0] }}
              transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
              className="absolute -top-6 -right-6 md:-top-10 md:-right-10 bg-primary p-4 md:p-6 rounded-2xl shadow-2xl z-20 hidden sm:block"
            >
               <Activity className="text-white w-6 h-6 md:w-8 md:h-8" />
            </motion.div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: false }}
            transition={{ delay: 0.5 }}
          >
            <Button 
              size="lg" 
              className="rounded-full px-10 h-14 font-bold bg-white text-black hover:bg-slate-200 transition-all hover:scale-105"
              onClick={() => openModal({
                id: 'ecosystem',
                title: copy.control.title_b,
                component: <PropertiesContent />,
                size: 'full'
              })}
            >
              {copy.control.cta}
            </Button>
          </motion.div>
        </div>
      </section>

      <section className="py-32 bg-muted/20 border-y border-border">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-20 items-center">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: false }}
              transition={{ duration: 0.8 }}
              className="relative"
            >
              <div className="rounded-[2.5rem] overflow-hidden shadow-2xl border-8 border-card">
                <img 
                  src="/dining-hall.jpg" 
                  alt={copy.dining.image_alt}
                  className="w-full h-full object-cover"
                />
              </div>
            </motion.div>

            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: false, margin: "-100px" }}
              variants={staggerContainer}
              className="space-y-10"
            >
              <ScrollRevealText className="space-y-4">
                <Badge className="bg-orange-100 text-orange-600 border-none px-4 py-1 text-[10px] font-bold uppercase tracking-widest">{copy.dining.eyebrow}</Badge>
                <h3 className="text-3xl md:text-5xl font-bold tracking-tight">{copy.dining.title}</h3>
                <p className="text-muted-foreground font-medium leading-relaxed">{copy.dining.desc}</p>
              </ScrollRevealText>

              <div className="grid gap-6">
                {copy.dining.features.map((item, i) => {
                  const Icon = DINING_ICONS[i];
                  return (
                  <motion.div key={i} variants={fadeInUp} className="flex gap-4 p-4 rounded-2xl hover:bg-card transition-colors">
                    <div className="w-10 h-10 rounded-xl bg-orange-50 text-orange-600 flex items-center justify-center shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="font-bold mb-1">{item.title}</h4>
                      <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                  );
                })}
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section id="resident" className="py-32 bg-muted/20 border-y border-border overflow-hidden">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid lg:grid-cols-2 gap-24 items-center">
            
            <motion.div 
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: false, margin: "-100px" }}
              transition={{ duration: 1 }}
              className="relative order-2 lg:order-1 flex justify-center"
              style={{ perspective: "1200px" }}
            >
              <motion.div 
                animate={{ rotateY: [0, 360] }}
                transition={{ duration: 20, repeat: Infinity, ease: "linear" }}
                className="relative w-[280px] h-[580px] bg-slate-900 rounded-[3rem] border-8 border-slate-900 shadow-2xl overflow-hidden ring-1 ring-white/10"
              >
                <div className="absolute inset-0 bg-background p-6 space-y-6">
                   <div className="flex justify-between items-center">
                      <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary">
                         <User className="w-4 h-4" />
                      </div>
                      <Bell className="w-4 h-4 text-muted-foreground" />
                   </div>
                   
                   <div className="space-y-1">
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{copy.resident.phone.welcome}</p>
                      <h5 className="text-xl font-black tracking-tight">{copy.resident.phone.name}</h5>
                   </div>

                   <div className="bg-primary p-5 rounded-2xl text-white space-y-4 shadow-lg shadow-primary/20">
                      <div className="flex justify-between items-start">
                         <p className="text-[10px] font-black uppercase opacity-60">{copy.resident.phone.digital_key}</p>
                         <Shield className="w-4 h-4 opacity-60" />
                      </div>
                      <p className="text-sm font-bold">{copy.resident.phone.room}</p>
                      <Button 
                        size="sm" 
                        className="w-full bg-white text-primary font-black text-[10px] uppercase tracking-widest h-10 rounded-xl"
                        onClick={() => openModal({
                          id: 'digital-key',
                          title: copy.resident.phone.digital_key,
                          component: <SettingsContent />,
                          size: 'sm'
                        })}
                      >
                         {copy.resident.phone.unlock}
                      </Button>
                   </div>

                   <div className="grid grid-cols-2 gap-3">
                      <div className="bg-muted/50 p-4 rounded-2xl border border-border/50">
                         <Utensils className="w-4 h-4 text-orange-500 mb-2" />
                         <p className="text-[9px] font-black text-muted-foreground uppercase">{copy.resident.phone.meals}</p>
                         <p className="text-sm font-black">{copy.resident.phone.plan_active}</p>
                      </div>
                      <div className="bg-muted/50 p-4 rounded-2xl border border-border/50">
                         <Waves className="w-4 h-4 text-cyan-500 mb-2" />
                         <p className="text-[9px] font-black text-muted-foreground uppercase">{copy.resident.phone.laundry}</p>
                         <p className="text-sm font-black">{copy.resident.phone.live_status}</p>
                      </div>
                   </div>

                   <div className="space-y-3">
                      <p className="text-[10px] font-black text-muted-foreground uppercase tracking-widest">{copy.resident.phone.feed}</p>
                      <div className="h-24 rounded-2xl border border-border p-3 flex gap-3 bg-muted/20">
                         <div className="w-10 h-10 rounded-lg bg-muted shrink-0" />
                         <div className="space-y-2 py-1 flex-1">
                            <div className="h-2 w-full bg-muted rounded-full" />
                            <div className="h-2 w-[70%] bg-muted/60 rounded-full" />
                         </div>
                      </div>
                   </div>
                </div>
              </motion.div>
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-primary/10 blur-[100px] -z-10" />
            </motion.div>

            <motion.div 
              initial="hidden"
              whileInView="visible"
              viewport={{ once: false, margin: "-100px" }}
              variants={staggerContainer}
              className="space-y-12 order-1 lg:order-2"
            >
              <ScrollRevealText className="space-y-6">
                <span className="text-[10px] font-black uppercase tracking-[0.4em] text-primary">{copy.resident.eyebrow}</span>
                <h2 className="text-5xl md:text-7xl font-bold tracking-tighter text-foreground leading-[0.95]">
                  {copy.resident.title_a} <br />
                  <span className="text-muted-foreground/30">{copy.resident.title_b}</span>
                </h2>
                <p className="text-lg text-muted-foreground font-medium leading-relaxed max-w-lg border-l-2 border-primary pl-6">
                  {copy.resident.desc}
                </p>
              </ScrollRevealText>

              <div className="grid gap-8">
                {copy.resident.features.map((item, i) => {
                  const Icon = RESIDENT_ICONS[i];
                  return (
                  <motion.div key={i} variants={fadeInUp} className="flex gap-6 group">
                    <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center text-foreground group-hover:bg-primary group-hover:text-white transition-all duration-300 shrink-0">
                      <Icon className="w-5 h-5" />
                    </div>
                    <div className="space-y-1">
                      <h4 className="text-lg font-black tracking-tight">{item.title}</h4>
                      <p className="text-sm text-muted-foreground font-medium leading-relaxed">{item.desc}</p>
                    </div>
                  </motion.div>
                  );
                })}
              </div>
            </motion.div>

          </div>
        </div>
      </section>

      <section id="pricing" className="py-32 bg-background relative overflow-hidden">
        <div className="max-w-7xl mx-auto px-6 relative z-10">
          <ScrollRevealText className="text-center mb-24">
            <Badge variant="outline" className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-[0.3em] border-primary/20 text-primary mb-6">
              {copy.pricing.eyebrow}
            </Badge>
            <h3 className="text-5xl md:text-7xl font-bold tracking-tighter mb-6">
              {copy.pricing.title_a} <br />
              <span className="text-muted-foreground/30 italic">{copy.pricing.title_b}</span>
            </h3>
            <p className="text-lg text-muted-foreground font-medium max-w-xl mx-auto">
              {copy.pricing.desc}
            </p>
          </ScrollRevealText>

          <motion.div 
            initial="hidden"
            whileInView="visible"
            viewport={{ once: false, margin: "-50px" }}
            variants={staggerContainer}
            className="grid md:grid-cols-3 gap-6 max-w-6xl mx-auto"
          >
            {copy.pricing.plans.map((plan, i) => {
              const highlighted = i === 1;
              return (
              <motion.div key={i} variants={fadeInUp} className="relative group">
                <Card className={`h-full p-8 rounded-[2.5rem] border transition-all duration-500 flex flex-col ${
                  highlighted
                    ? 'border-primary bg-primary/5 shadow-2xl ring-1 ring-primary/10' 
                    : 'border-border bg-card hover:border-primary/20 hover:shadow-xl'
                }`}>
                  {highlighted && (
                    <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[8px] font-black px-4 py-1.5 rounded-full uppercase tracking-widest shadow-md">
                      {copy.pricing.recommended}
                    </div>
                  )}
                  
                  <div className="mb-8">
                    <h4 className="text-[10px] font-black text-muted-foreground uppercase tracking-[0.2em] mb-3">{PLAN_NAMES[i]}</h4>
                    <div className="flex items-baseline gap-1 mb-3">
                      <span className="text-5xl font-bold tracking-tighter">${plan.price}</span>
                      <span className="text-muted-foreground text-[9px] font-black uppercase tracking-widest">{copy.pricing.per_month}</span>
                    </div>
                    <p className="text-xs text-muted-foreground font-medium leading-relaxed">{plan.desc}</p>
                  </div>

                  <ul className="space-y-4 mb-10 flex-1">
                    {plan.features.map((f, j) => (
                      <li key={j} className="flex items-center gap-3 text-[13px] font-medium text-foreground/70 group-hover:text-foreground transition-colors">
                        <div className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${highlighted ? 'bg-primary/20 text-primary' : 'bg-muted text-muted-foreground'}`}>
                          <Check className="w-2.5 h-2.5" strokeWidth={3} />
                        </div>
                        {f}
                      </li>
                    ))}
                  </ul>

                  <Button 
                    className={`w-full h-14 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all ${
                      highlighted
                        ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/20 hover:scale-[1.02]' 
                        : 'bg-foreground text-background hover:bg-foreground/90'
                    }`}
                    onClick={() => openModal({
                      id: `plan-${PLAN_NAMES[i]}`,
                      title: `${PLAN_NAMES[i]} Tier Enrollment`,
                      component: <FinanceContent />,
                      size: 'lg'
                    })}
                  >
                    {plan.cta}
                  </Button>
                </Card>
              </motion.div>
              );
            })}
          </motion.div>
        </div>
        
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[1000px] h-[600px] bg-primary/5 blur-[160px] -z-10 rounded-full" />
      </section>

      <section className="py-32 bg-background">
        <div className="max-w-3xl mx-auto px-6">
          <motion.h2 
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false }}
            className="text-3xl font-bold text-center mb-16"
          >
            {copy.faq.heading}
          </motion.h2>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false }}
            transition={{ delay: 0.2 }}
          >
            <Accordion type="single" collapsible className="space-y-4">
              {copy.faq.items.map((item, i) => (
                <AccordionItem key={i} value={`item-${i}`} className="bg-muted/30 border-none rounded-2xl px-6">
                  <AccordionTrigger className="font-bold py-6 hover:no-underline">{item.q}</AccordionTrigger>
                  <AccordionContent className="text-muted-foreground pb-6 leading-relaxed">{item.a}</AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </motion.div>
        </div>
      </section>

      <section className="py-40 bg-background border-t border-border">
        <div className="max-w-7xl mx-auto px-6">
          <motion.div 
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: false }}
            transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
            className="bg-slate-950 rounded-[3rem] p-12 md:p-24 text-center text-white relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 blur-[120px] rounded-full -mr-32 -mt-32" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-primary/5 blur-[100px] rounded-full -ml-20 -mb-20" />

            <div className="relative z-10 max-w-3xl mx-auto space-y-10">
              <div className="space-y-6">
                <h2 className="text-5xl md:text-7xl font-bold tracking-tighter leading-[1.1]">
                  {copy.cta.title_a} <br />
                  <span className="text-primary italic">{copy.cta.title_b}</span>
                </h2>
                <p className="text-lg md:text-xl text-slate-400 font-medium leading-relaxed max-w-xl mx-auto">
                  {copy.cta.desc}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <Button 
                    size="lg" 
                    className="h-16 px-10 rounded-2xl bg-primary text-primary-foreground font-bold text-base shadow-xl shadow-primary/20 transition-all"
                    asChild
                  >
                    <Link href="/signup">{copy.cta.start}</Link>
                  </Button>
                </motion.div>
                <motion.div whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.97 }}>
                  <Button 
                    size="lg" 
                    variant="outline" 
                    className="h-16 px-10 rounded-2xl border-white/10 text-white bg-white/5 backdrop-blur-md hover:bg-white/10 font-bold text-base transition-all"
                    onClick={() => openModal({
                      id: 'contact',
                      title: copy.cta.sales,
                      component: <StaffContent />,
                      size: 'md'
                    })}
                  >
                    {copy.cta.sales}
                  </Button>
                </motion.div>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
