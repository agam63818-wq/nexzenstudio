'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useRef, useState, useCallback } from 'react';
import {
  Play,
  Sparkles,
  Send,
  ArrowRight,
  Brain,
  Gamepad2,
  Download,
  Bot,
  Cpu,
  ShoppingBag,
} from 'lucide-react';
import {
  motion,
  useReducedMotion,
  useMotionValue,
  useSpring,
  useTransform,
  type MotionValue,
} from 'framer-motion';
import { InstagramIcon, YoutubeIcon, GithubIcon } from '@/components/ui/brand-icons';
import { AdaptiveThree } from '@/components/three/adaptive-three';
import { SOCIALS } from '@/lib/nav';

const ICONS = { instagram: InstagramIcon, youtube: YoutubeIcon, github: GithubIcon, send: Send };

const BADGE_ITEMS = ['AI', 'Games', 'Apps', 'Automation', 'Resources'];

/* Floating holographic cards that orbit the supplied founder image.
   Cards stay relative to the image stage so their status badges travel with
   them through every transform and animation frame. */
type FloatCard = {
  id: string;
  title: string;
  desc: string;
  icon: typeof Brain;
  accent: string;
  glow: string;
  pos: string;
  depth: number;
  delay: number;
  href: string;
  status: 'LIVE' | 'COMING SOON';
  table?: string;
  mobile?: boolean;
};

const FLOAT_CARDS: FloatCard[] = [
  {
    id: 'prompts',
    title: 'AI Prompts',
    desc: 'ChatGPT, Claude, Gemini & more',
    icon: Brain,
    accent: 'from-neon-purple/30 to-neon-blue/12',
    glow: 'shadow-[0_0_40px_-8px_rgba(155,109,255,0.65)]',
    pos: 'left-[6%] top-[7%] sm:left-[3%] sm:top-[8%]',
    depth: 12,
    delay: 0.65,
    href: '/prompts',
    status: 'LIVE',
    table: 'prompts',
    mobile: true,
  },
  {
    id: 'neurozen',
    title: 'NeuroZen',
    desc: 'Brain training & cognitive games',
    icon: Cpu,
    accent: 'from-neon-magenta/28 to-neon-purple/12',
    glow: 'shadow-[0_0_40px_-8px_rgba(224,64,251,0.62)]',
    pos: 'right-[2%] top-[54%] sm:right-[2%] sm:top-[54%]',
    depth: 12,
    delay: 0.8,
    href: '/games',
    status: 'LIVE',
  },
  {
    id: 'games',
    title: 'Games',
    desc: 'Play online games',
    icon: Gamepad2,
    accent: 'from-neon-purple/28 to-neon-magenta/12',
    glow: 'shadow-[0_0_40px_-8px_rgba(155,109,255,0.62)]',
    pos: 'left-[6%] top-[56%] sm:left-[3%] sm:top-[58%]',
    depth: 12,
    delay: 0.95,
    href: '/games',
    status: 'LIVE',
    table: 'games',
    mobile: true,
  },
  {
    id: 'apk',
    title: 'APK Store',
    desc: 'Discover Android apps',
    icon: Download,
    accent: 'from-neon-blue/28 to-neon-cyan/12',
    glow: 'shadow-[0_0_40px_-8px_rgba(79,142,247,0.62)]',
    pos: 'right-[2%] top-[73%] sm:right-[2%] sm:top-[73%]',
    depth: 14,
    delay: 1.1,
    href: '/apks',
    status: 'LIVE',
    table: 'apks',
  },
  {
    id: 'tools',
    title: 'AI Tools',
    desc: 'Explore powerful AI tools',
    icon: Bot,
    accent: 'from-neon-blue/28 to-neon-purple/12',
    glow: 'shadow-[0_0_40px_-8px_rgba(79,142,247,0.58)]',
    pos: 'left-[8%] bottom-[3%] sm:left-[8%] sm:bottom-[3%]',
    depth: 16,
    delay: 1.25,
    href: '/tools',
    status: 'LIVE',
    table: 'tools',
  },
  {
    id: 'digital-store',
    title: 'Digital Store',
    desc: 'Premium digital products',
    icon: ShoppingBag,
    accent: 'from-neon-purple/30 to-neon-blue/12',
    glow: 'shadow-[0_0_40px_-8px_rgba(155,109,255,0.68)]',
    pos: 'left-[38%] bottom-[3%] sm:left-[38%] sm:bottom-[3%]',
    depth: 18,
    delay: 1.4,
    href: '/store',
    status: 'COMING SOON',
    mobile: true,
  },
];

const STATS = [
  { val: '10K+', label: 'Downloads' },
  { val: '5K+', label: 'Visitors' },
  { val: '50+', label: 'AI Prompts' },
  { val: '25+', label: 'Tools' },
];

/* ── Magnetic button wrapper ────────────────────────────────────────────── */
function Magnetic({ children, className }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 260, damping: 18 });
  const sy = useSpring(y, { stiffness: 260, damping: 18 });

  const onMove = (e: React.MouseEvent) => {
    if (reduce || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * 0.35);
    y.set((e.clientY - (r.top + r.height / 2)) * 0.35);
  };
  const reset = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.div
      ref={ref}
      onMouseMove={onMove}
      onMouseLeave={reset}
      style={{ x: sx, y: sy }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ── Single floating glass card with 3D tilt + parallax ─────────────────── */
function HoloCard({
  card,
  mx,
  my,
  reduce,
  count,
}: {
  card: FloatCard;
  mx: MotionValue<number>;
  my: MotionValue<number>;
  reduce: boolean | null;
  count?: number;
}) {
  const Icon = card.icon;
  // Parallax offset relative to pointer (opposite direction, scaled by depth)
  const px = useTransform(mx, (v) => -v * card.depth);
  const py = useTransform(my, (v) => -v * card.depth);
  // Spring-smoothed 3D tilt + subtle counter-rotation so cards face the camera
  const tiltX = useSpring(useTransform(my, (v) => -v * 12), { stiffness: 260, damping: 26 });
  const tiltY = useSpring(useTransform(mx, (v) => v * 12), { stiffness: 260, damping: 26 });
  const tiltZ = useTransform(mx, (v) => v * 5);

  const glareRef = useRef<HTMLDivElement>(null);
  const onGlareMove = useCallback(
    (e: React.MouseEvent) => {
      if (reduce || !glareRef.current) return;
      const r = e.currentTarget.getBoundingClientRect();
      glareRef.current.style.setProperty('--gx', `${((e.clientX - r.left) / r.width) * 100}%`);
      glareRef.current.style.setProperty('--gy', `${((e.clientY - r.top) / r.height) * 100}%`);
    },
    [reduce]
  );

  const isComingSoon = card.status === 'COMING SOON';
  const cardInner = (
    <motion.div
      onMouseMove={reduce ? undefined : onGlareMove}
      style={reduce ? {} : { rotateX: tiltX, rotateY: tiltY, rotateZ: tiltZ, transformStyle: 'preserve-3d' }}
      whileHover={reduce ? {} : { scale: 1.06 }}
      className={`gradient-border-animated group/card relative isolate overflow-visible rounded-2xl bg-gradient-to-br ${card.accent} ${card.glow} p-3 transition-shadow duration-300 hover:shadow-card-hover sm:p-3.5`}
    >
      {/* pointer-following glare */}
      <div className="card-glare" ref={glareRef} />
      {/* static top sheen */}
      <div className="pointer-events-none absolute inset-0 rounded-2xl bg-card-shine opacity-60" />

      {/* Status is anchored to this card, never the viewport or orbit stage. */}
      <span
        aria-label={`Status: ${card.status}`}
        className={`absolute right-2 top-2 z-10 inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-[0.14em] backdrop-blur-md sm:text-[8px] ${
          isComingSoon
            ? 'border-neon-purple/35 bg-neon-purple/15 text-violet-200'
            : 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
        }`}
      >
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isComingSoon
              ? 'bg-neon-purple shadow-[0_0_6px_rgba(155,109,255,0.9)]'
              : 'animate-pulse bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.9)]'
          }`}
        />
        {card.status}
      </span>

      <div className="relative flex items-center gap-2.5 pt-4">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-white/15 bg-white/10 sm:h-9 sm:w-9">
          <Icon size={16} className="text-white" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[13px] font-semibold text-white sm:text-sm">{card.title}</p>
          <p className="truncate text-[10px] leading-tight text-slate-300/80 sm:text-[11px]">
            {card.desc}
          </p>
        </div>
      </div>

      {/* Optional live published count */}
      {typeof count === 'number' && count > 0 && (
        <div className="relative mt-2 flex items-center justify-between border-t border-white/10 pt-1.5">
          <span className="font-display text-sm font-black text-gradient">{count}+</span>
          <span className="text-[9px] uppercase tracking-[0.15em] text-slate-400">
            {card.table === 'image_prompts' || card.table === 'video_prompts' ? 'Prompts' : card.title}
          </span>
        </div>
      )}
    </motion.div>
  );

  return (
    <motion.div
      className={`pointer-events-auto absolute ${card.pos} w-[132px] sm:w-[184px] ${card.mobile ? '' : 'hidden sm:block'}`}
      style={reduce ? {} : { x: px, y: py }}
      initial={reduce ? {} : { opacity: 0, scale: 0.6, y: 20 }}
      animate={reduce ? {} : { opacity: 1, scale: 1, y: 0 }}
      transition={{ duration: 0.7, delay: card.delay, ease: [0.22, 1, 0.36, 1] }}
    >
      <motion.div
        className="animate-[card-levitate_var(--dur)_ease-in-out_infinite]"
        style={{ ['--dur' as string]: `${5 + card.depth * 0.06}s` }}
      >
        {card.href ? (
          <Link
            href={card.href}
            aria-label={`${card.title} — ${card.desc} — ${card.status}`}
            className="tap-target flex flex-col justify-center rounded-2xl focus-visible:ring-2 focus-visible:ring-neon-purple focus-visible:ring-offset-2 focus-visible:ring-offset-space-950"
          >
            {cardInner}
          </Link>
        ) : (
          <div className="flex flex-col justify-center rounded-2xl">{cardInner}</div>
        )}
      </motion.div>
    </motion.div>
  );
}

export function HeroClient({
  exploreHref,
  workHref,
  counts,
}: {
  exploreHref: string;
  workHref: string;
  counts?: Record<string, number>;
}) {
  const reduce = useReducedMotion();
  const stageRef = useRef<HTMLDivElement>(null);

  // Normalised pointer -1..1 (springed for smoothness) — drives everything.
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const smx = useSpring(mx, { stiffness: 120, damping: 20, mass: 0.4 });
  const smy = useSpring(my, { stiffness: 120, damping: 20, mass: 0.4 });

  // Plain pointer object for the R3F camera rig (updated via listener).
  const [scenePointer, setScenePointer] = useState({ x: 0, y: 0 });

  const onPointerMove = useCallback(
    (e: React.MouseEvent) => {
      if (reduce) return;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const nx = (e.clientX / w) * 2 - 1;
      const ny = (e.clientY / h) * 2 - 1;
      mx.set(nx);
      my.set(ny);
      setScenePointer({ x: nx, y: -ny });
    },
    [mx, my, reduce]
  );

  // Portrait parallax (moves WITH pointer slightly for depth)
  const portraitX = useTransform(smx, (v) => v * 14);
  const portraitY = useTransform(smy, (v) => v * 10);

  const fadeUp = (delay = 0) =>
    reduce
      ? {}
      : {
          initial: { opacity: 0, y: 28 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: 0.7, delay, ease: [0.22, 1, 0.36, 1] as const },
        };

  // Split-text: animate each word of the headline.
  const words = ['Build.', 'Create.', 'Inspire.'];

  return (
    <section
      onMouseMove={onPointerMove}
      className="relative flex min-h-[92vh] scroll-mt-20 items-center overflow-hidden px-4 pb-24 pt-[clamp(4.75rem,8vh,7rem)] md:px-8 md:pb-20 md:pt-20 xl:pl-24"
    >
      {/* ── Cosmic background layers ──────────────────────────────────── */}
      <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
        {/* deep gradient base */}
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_120%_90%_at_70%_10%,rgba(31,20,84,0.55),transparent_60%),radial-gradient(ellipse_100%_80%_at_20%_100%,rgba(9,20,64,0.5),transparent_55%)]" />
        {/* faint grid */}
        <div
          className="absolute inset-0 opacity-[0.35]"
          style={{
            backgroundImage:
              'linear-gradient(rgba(155,109,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(155,109,255,0.05) 1px, transparent 1px)',
            backgroundSize: '64px 64px',
            maskImage: 'radial-gradient(ellipse 80% 70% at 50% 40%, black, transparent)',
            WebkitMaskImage: 'radial-gradient(ellipse 80% 70% at 50% 40%, black, transparent)',
          }}
        />
        {/* nebula blobs */}
        <div className="nebula-1 absolute -left-1/4 -top-1/4 h-[720px] w-[720px] rounded-full bg-neon-purple/[0.13] blur-[140px]" />
        <div className="nebula-2 absolute -right-1/5 top-1/4 h-[640px] w-[640px] rounded-full bg-neon-blue/[0.11] blur-[120px]" />
        <div className="nebula-3 absolute bottom-0 left-1/3 h-[520px] w-[520px] rounded-full bg-neon-magenta/[0.09] blur-[100px]" />
        {/* aurora sweep */}
        <div className="aurora-sweep absolute inset-x-0 top-0 h-[45%] opacity-40" />
        {/* light streaks */}
        <div className="light-streak light-streak-1" />
        <div className="light-streak light-streak-2" />
      </div>

      {/* ── Desktop vertical social rail ──────────────────────────────── */}
      <motion.div
        className="absolute left-4 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-3 xl:flex"
        {...(reduce
          ? {}
          : { initial: { opacity: 0, x: -20 }, animate: { opacity: 1, x: 0 }, transition: { duration: 0.6, delay: 0.9 } })}
      >
        <span className="mb-1 rotate-180 text-center text-[10px] uppercase tracking-[0.3em] text-slate-500 [writing-mode:vertical-rl]">
          Follow
        </span>
        {SOCIALS.map((s) => {
          const Icon = ICONS[s.icon];
          return (
            <motion.a
              key={s.label}
              href={s.href}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={s.label}
              whileHover={reduce ? {} : { scale: 1.18, y: -2 }}
              transition={{ type: 'spring', stiffness: 400, damping: 17 }}
              className="tap-target grid place-items-center rounded-full glass text-slate-400 transition-colors duration-200 hover:text-white hover:shadow-neon-sm"
            >
              <Icon size={17} />
            </motion.a>
          );
        })}
        <div className="mx-auto mt-1 h-14 w-px bg-gradient-to-b from-white/25 to-transparent" />
      </motion.div>

      {/* ── Main grid ─────────────────────────────────────────────────── */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1440px] items-center gap-10 lg:grid-cols-[minmax(0,0.84fr)_minmax(0,1.16fr)] lg:gap-8 xl:gap-14">
        {/* ─────────── LEFT: copy ─────────── */}
        <div className="order-2 text-center lg:order-1 lg:text-left">
          {/* pill badge */}
          <motion.div {...fadeUp(0.1)}>
            <span className="inline-flex items-center gap-2 rounded-full glass px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-300">
              <Sparkles size={12} className="text-neon-purple animate-pulse-glow" />
              {BADGE_ITEMS.join(' • ')}
            </span>
          </motion.div>

          {/* headline — split-text word reveal */}
          <h1 className="mt-6 font-display text-6xl font-black leading-[0.98] tracking-tight sm:text-7xl xl:text-[5.4rem]">
            {words.map((w, i) => (
              <span key={w} className="block overflow-hidden">
                <motion.span
                  className={`inline-block ${w === 'Inspire.' ? 'shimmer-text' : 'text-white'}`}
                  initial={reduce ? {} : { y: '110%', opacity: 0 }}
                  animate={reduce ? {} : { y: '0%', opacity: 1 }}
                  transition={{ duration: 0.85, delay: 0.25 + i * 0.13, ease: [0.22, 1, 0.36, 1] }}
                >
                  {w}
                </motion.span>
              </span>
            ))}
          </h1>

          {/* sub-copy */}
          <motion.p
            className="mx-auto mt-6 max-w-lg text-base leading-relaxed text-slate-400 lg:mx-0"
            {...fadeUp(0.7)}
          >
            A premium technology studio for AI, games, apps, automation and digital products — built to turn curious ideas into useful experiences.
          </motion.p>

          {/* CTAs */}
          <motion.div
            className="mt-9 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center lg:justify-start"
            {...fadeUp(0.85)}
          >
            <Magnetic>
              <Link
                href={exploreHref}
                className="group relative flex tap-target items-center justify-center gap-2 overflow-hidden rounded-full bg-neon-gradient px-8 py-3.5 font-semibold text-white shadow-neon-md transition-shadow duration-300 hover:shadow-neon-lg"
              >
                <span className="absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-500 group-hover:translate-x-full" />
                <Sparkles size={16} />
                Explore Now
                <ArrowRight size={15} className="transition-transform duration-300 group-hover:translate-x-1" />
              </Link>
            </Magnetic>
            <Magnetic>
              <Link
                href={workHref}
                className="flex tap-target items-center justify-center gap-2 rounded-full border border-white/20 bg-white/[0.05] px-8 py-3.5 font-semibold text-white backdrop-blur-sm transition-all duration-300 hover:border-white/40 hover:bg-white/10"
              >
                <Play size={15} className="text-neon-blue" />
                View My Work
              </Link>
            </Magnetic>
          </motion.div>

          {/* stats */}
          <motion.div
            className="mt-10 flex flex-wrap items-center justify-center gap-x-5 gap-y-3 lg:flex-nowrap lg:justify-start xl:gap-x-6"
            {...fadeUp(1)}
          >
            {STATS.map((s) => (
              <div key={s.label} className="flex items-baseline gap-1.5 whitespace-nowrap">
                <span className="font-display text-2xl font-black text-gradient">{s.val}</span>
                <span className="text-xs text-slate-500">{s.label}</span>
              </div>
            ))}
          </motion.div>
        </div>

        {/* ─────────── RIGHT: supplied cinematic founder image ─────────── */}
        <motion.div
          ref={stageRef}
          className="perspective-1000 order-1 relative mx-auto aspect-[16/9] w-full max-w-[780px] lg:order-2"
          initial={reduce ? {} : { opacity: 0, scale: 0.96 }}
          animate={reduce ? {} : { opacity: 1, scale: 1 }}
          transition={{ duration: 0.9, delay: 0.18, ease: [0.22, 1, 0.36, 1] }}
        >
          {/* Keep the existing orbital R3F layer as a depth system around the photo. */}
          <div className="pointer-events-none absolute inset-[-12%] z-0 opacity-80 sm:inset-[-10%]">
            <AdaptiveThree pointer={scenePointer} />
          </div>

          <div className="pointer-events-none absolute -inset-10 rounded-[3rem] bg-[radial-gradient(ellipse_at_65%_50%,rgba(155,109,255,0.25),transparent_62%)] blur-3xl" />

          {/* The supplied image is kept at its native composition and blended at
              the edges instead of being placed in a hard rectangular frame. */}
          <motion.div
            className="absolute inset-0 z-10"
            style={reduce ? {} : { x: portraitX, y: portraitY }}
          >
            <div className="hero-photo-shell relative h-full w-full overflow-hidden rounded-[2.25rem]">
              <Image
                src="/hero/founder-workspace.png"
                alt="NexZen Studio founder in a cinematic purple technology workspace"
                fill
                priority
                quality={90}
                sizes="(max-width: 1023px) 100vw, 60vw"
                className="select-none object-contain object-center"
                draggable={false}
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-space-950/90 via-space-950/20 to-transparent" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-space-950/70 via-transparent to-transparent" />
              <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_45%,transparent_32%,rgba(7,8,24,0.22)_78%,rgba(3,4,13,0.55)_100%)]" />
              <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,transparent_34%,rgba(155,109,255,0.1)_52%,transparent_70%)] mix-blend-screen" />
            </div>
          </motion.div>

          {/* Six accessible glass cards stay inside this stage. Their status
              badges are descendants of each transformed card wrapper. */}
          <div className="pointer-events-none absolute inset-0 z-20">
            {FLOAT_CARDS.map((card) => (
              <HoloCard
                key={card.id}
                card={card}
                mx={smx}
                my={smy}
                reduce={reduce}
                count={card.table ? counts?.[card.table] : undefined}
              />
            ))}
          </div>
        </motion.div>
      </div>

      {/* ── Bottom tagline / scroll cue ───────────────────────────────── */}
      <motion.div
        className="absolute bottom-6 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2"
        {...(reduce ? {} : { initial: { opacity: 0 }, animate: { opacity: 1 }, transition: { delay: 1.6, duration: 0.6 } })}
      >
        <p className="text-center text-xs text-slate-500">
          Powered by <span className="text-neon-magenta">Passion.</span> Driven by{' '}
          <span className="text-neon-blue">AI.</span> Built for the{' '}
          <span className="text-gradient font-semibold">Future.</span>
        </p>
        <div className="hidden h-7 w-px overflow-hidden rounded-full bg-white/10 md:block">
          <div className="h-3.5 w-full animate-[slide-up_1.5s_ease-in-out_infinite] bg-gradient-to-b from-neon-purple to-transparent" />
        </div>
      </motion.div>
    </section>
  );
}
