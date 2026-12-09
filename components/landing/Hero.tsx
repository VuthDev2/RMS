'use client';

import { useRef, useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { ArrowRight, Home, Zap, Play } from 'lucide-react';
import { TypingHeadline } from './Typography';
import { DriftingElement } from './DriftingElement';
import { useModal } from '@/contexts/modal-context';
import { useLanguage } from '@/contexts/language-context';
import { marketingCopy } from '@/lib/i18n/marketing';

export const Hero = () => {
  const { openModal } = useModal();
  const { language } = useLanguage();
  const copy = marketingCopy[language];
  const containerRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlayingDemo, setIsPlayingDemo] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [progress, setProgress] = useState(0);
  const [isMuted, setIsMuted] = useState(true);

  const { scrollYProgress: heroScroll } = useScroll({
    target: containerRef,
    offset: ["start start", "end start"]
  });

  const heroOpacity = useTransform(heroScroll, [0, 0.6], [1, 0]);
  const heroScale = useTransform(heroScroll, [0, 0.6], [1, 0.85]);
  const heroTextY = useTransform(heroScroll, [0, 0.6], [0, -100]);

  useEffect(() => {
    if (isPlayingDemo && videoRef.current) {
      videoRef.current.playbackRate = 0.75;
    }
  }, [isPlayingDemo]);

  const togglePlay = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play();
        setIsPaused(false);
      } else {
        videoRef.current.pause();
        setIsPaused(true);
      }
    }
  };

  const skip = (e: React.MouseEvent, seconds: number) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.currentTime += seconds;
    }
  };

  const toggleMute = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (videoRef.current) {
      videoRef.current.muted = !videoRef.current.muted;
      setIsMuted(videoRef.current.muted);
    }
  };

  const onTimeUpdate = () => {
    if (videoRef.current) {
      const p = (videoRef.current.currentTime / videoRef.current.duration) * 100;
      setProgress(p);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (videoRef.current) {
      const rect = e.currentTarget.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const percentage = x / rect.width;
      videoRef.current.currentTime = percentage * videoRef.current.duration;
    }
  };

  return (
    <section ref={containerRef} className="relative h-screen flex items-center justify-center overflow-hidden bg-black">
      <AnimatePresence>
        {isPlayingDemo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/95 backdrop-blur-2xl"
            onClick={() => setIsPlayingDemo(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative w-full max-w-5xl aspect-video rounded-[3rem] overflow-hidden shadow-[0_0_100px_rgba(0,0,0,0.8)] border border-white/5 bg-black"
              onClick={(e) => e.stopPropagation()}
            >
              <video
                ref={videoRef}
                autoPlay
                muted={isMuted}
                playsInline
                loop
                className="w-full h-full object-cover"
                onEnded={() => setIsPlayingDemo(false)}
              >
                <source src="/dorm-demo.mp4" type="video/mp4" />
              </video>

              <div
                className="absolute top-8 right-8 opacity-0 hover:opacity-100 transition-opacity cursor-pointer"
                onClick={() => setIsPlayingDemo(false)}
              >
                <div className="h-12 w-12 rounded-full bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center text-white">
                  <Zap className="w-6 h-6 rotate-45" />
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        style={{ scale: heroScale, opacity: isPlayingDemo ? 0 : heroOpacity }}
        className="absolute inset-0 z-0"
      >
        <img
          src="/hero-bg.jpg"
          alt={copy.hero.title}
          className="w-full h-full object-cover blur-[3px]"
        />
        <div className="absolute inset-0 bg-black/50 dark:bg-black/70 backdrop-blur-[2px]" />
      </motion.div>

      <DriftingElement className="absolute top-1/4 left-[10%] z-10 hidden lg:block">
        <div className="w-16 h-16 rounded-2xl bg-white/5 backdrop-blur-xl border border-white/10 flex items-center justify-center text-white/20">
          <Home className="w-8 h-8" />
        </div>
      </DriftingElement>

      <DriftingElement className="absolute bottom-1/4 right-[10%] z-10 hidden lg:block" delay={2}>
        <div className="w-20 h-20 rounded-[2rem] bg-primary/10 backdrop-blur-xl border border-primary/20 flex items-center justify-center text-primary/30">
          <Zap className="w-10 h-10" />
        </div>
      </DriftingElement>

      <motion.div
        style={{ opacity: isPlayingDemo ? 0 : heroOpacity, y: heroTextY, scale: heroScale }}
        className="relative z-10 max-w-5xl mx-auto px-6 text-center"
      >
        <div className="space-y-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-white/60">
            {copy.hero.eyebrow}
          </p>

          <h1 className="text-4xl font-semibold tracking-tight text-white leading-[1.12] sm:text-5xl lg:text-6xl">
            {copy.hero.title} <br />
            <span className="text-primary">
              <TypingHeadline text={copy.hero.title_accent} />
            </span>
          </h1>

          <p className="mx-auto max-w-xl text-balance text-base leading-relaxed text-white/75 sm:text-lg">
            {copy.hero.subtitle}
          </p>

          <div className="flex flex-col justify-center gap-3 pt-2 sm:flex-row">
            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Button
                className="h-11 rounded-lg bg-primary px-6 text-sm font-semibold text-primary-foreground shadow-lg shadow-primary/25"
                asChild
              >
                <Link href="/signup">
                  {copy.hero.cta_start} <ArrowRight className="ml-2 size-4" />
                </Link>
              </Button>
            </motion.div>

            <motion.div whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }}>
              <Button
                onClick={() => setIsPlayingDemo(true)}
                variant="outline"
                className="h-11 rounded-lg border-white/25 bg-white/10 px-6 text-sm font-semibold text-white backdrop-blur-md transition-all hover:bg-white/15"
              >
                <Play className="mr-2 size-4 fill-primary" /> {copy.hero.cta_secondary}
              </Button>
            </motion.div>
          </div>
        </div>
      </motion.div>

      <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-10 animate-bounce">
        <div className="w-6 h-10 border-2 border-white/20 rounded-full flex justify-center p-1">
          <div className="w-1 h-2 bg-white/40 rounded-full" />
        </div>
      </div>
    </section>
  );
};
