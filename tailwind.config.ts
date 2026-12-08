import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Midnight Studio tokens
        ink: '#07080F',
        surface: '#0E1020',
        raised: '#151833',
        line: 'rgba(255,255,255,0.08)',
        fg: '#F4F5FB',
        muted: '#9AA0B8',
        violet: { DEFAULT: '#8B5CF6', 300: '#C4B5FD', 400: '#A78BFA', 500: '#8B5CF6', 600: '#7C3AED' },
        cyan: { DEFAULT: '#22D3EE', 300: '#67E8F9', 400: '#22D3EE', 500: '#06B6D4' },
        // Legacy aliases (admin + older views) remapped onto the new palette
        space: {
          950: '#07080F',
          900: '#0E1020',
          850: '#121429',
          800: '#151833',
          700: '#1C2042',
        },
        neon: {
          blue: '#6D7CF7',
          purple: '#8B5CF6',
          magenta: '#A78BFA',
          cyan: '#22D3EE',
          pink: '#ff4081',
          gold: '#ffd740',
        },
        glass: {
          white: 'rgba(255,255,255,0.06)',
          border: 'rgba(255,255,255,0.12)',
        },
      },
      fontFamily: {
        sans: ['var(--font-sans)', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'ui-monospace', 'monospace'],
      },
      backgroundImage: {
        'neon-gradient':
          'linear-gradient(120deg, #8B5CF6 0%, #22D3EE 100%)',
        'neon-gradient-r':
          'linear-gradient(240deg, #8B5CF6 0%, #22D3EE 100%)',
        'brand':
          'linear-gradient(120deg, #8B5CF6 0%, #22D3EE 100%)',
        'aurora':
          'linear-gradient(120deg, #22D3EE 0%, #8B5CF6 60%, #A78BFA 100%)',
        'card-shine':
          'linear-gradient(135deg, rgba(255,255,255,0.08) 0%, rgba(255,255,255,0) 60%)',
        'grid-pattern':
          'linear-gradient(rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.03) 1px, transparent 1px)',
      },
      borderRadius: {
        card: '20px',
      },
      backgroundSize: {
        'grid': '60px 60px',
      },
      boxShadow: {
        'neon-sm': '0 6px 20px -6px rgba(139,92,246,0.55)',
        'neon-md': '0 10px 30px -10px rgba(139,92,246,0.65)',
        'neon-lg': '0 16px 50px -12px rgba(139,92,246,0.6), 0 0 80px -20px rgba(34,211,238,0.35)',
        'lift': '0 24px 60px -24px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.06)',
        'neon-blue': '0 0 30px rgba(79,142,247,0.5)',
        'neon-magenta': '0 0 30px rgba(224,64,251,0.5)',
        'glass': '0 8px 32px rgba(0,0,0,0.4), inset 0 1px 0 rgba(255,255,255,0.1)',
        'glass-lg': '0 20px 60px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.12)',
        'card-hover': '0 20px 60px rgba(155,109,255,0.25), 0 0 0 1px rgba(155,109,255,0.3)',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        'float-slow': {
          '0%, 100%': { transform: 'translateY(0px) rotate(0deg)' },
          '50%': { transform: 'translateY(-18px) rotate(3deg)' },
        },
        'spin-slow': {
          from: { transform: 'rotate(0deg)' },
          to: { transform: 'rotate(360deg)' },
        },
        'spin-reverse': {
          from: { transform: 'rotate(360deg)' },
          to: { transform: 'rotate(0deg)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% center' },
          '100%': { backgroundPosition: '200% center' },
        },
        'pulse-glow': {
          '0%, 100%': { opacity: '0.6', transform: 'scale(1)' },
          '50%': { opacity: '1', transform: 'scale(1.05)' },
        },
        'slide-up': {
          from: { opacity: '0', transform: 'translateY(30px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': {
          from: { opacity: '0', transform: 'translateX(30px)' },
          to: { opacity: '1', transform: 'translateX(0)' },
        },
        'fade-in': {
          from: { opacity: '0' },
          to: { opacity: '1' },
        },
        'scale-in': {
          from: { opacity: '0', transform: 'scale(0.9)' },
          to: { opacity: '1', transform: 'scale(1)' },
        },
        'border-spin': {
          '0%': { '--border-angle': '0deg' },
          '100%': { '--border-angle': '360deg' },
        },
        'nebula-drift-1': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(50px, -40px) scale(1.15)' },
          '66%': { transform: 'translate(-30px, 20px) scale(0.9)' },
        },
        'nebula-drift-2': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '33%': { transform: 'translate(-40px, 30px) scale(0.92)' },
          '66%': { transform: 'translate(25px, -20px) scale(1.08)' },
        },
        'nebula-drift-3': {
          '0%, 100%': { transform: 'translate(0, 0) scale(1)' },
          '50%': { transform: 'translate(30px, -30px) scale(1.1)' },
        },
        'count-up': {
          from: { opacity: '0', transform: 'translateY(20px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'progress-bar': {
          from: { transform: 'scaleX(0)' },
          to: { transform: 'scaleX(1)' },
        },
        'particle-float': {
          '0%': { transform: 'translateY(100vh) scale(0)', opacity: '0' },
          '10%': { opacity: '1' },
          '90%': { opacity: '1' },
          '100%': { transform: 'translateY(-10vh) scale(1)', opacity: '0' },
        },
        'hero-ring-spin': {
          from: { transform: 'rotateX(68deg) rotateZ(0deg)' },
          to: { transform: 'rotateX(68deg) rotateZ(360deg)' },
        },
        'hero-orb-float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-14px)' },
        },
        'gradient-shift': {
          '0%, 100%': { backgroundPosition: '0% 50%' },
          '50%': { backgroundPosition: '100% 50%' },
        },
        'text-reveal': {
          from: { clipPath: 'inset(0 100% 0 0)' },
          to: { clipPath: 'inset(0 0% 0 0)' },
        },
        'nav-slide-down': {
          from: { opacity: '0', transform: 'translateY(-10px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        float: 'float 6s ease-in-out infinite',
        'float-slow': 'float-slow 8s ease-in-out infinite',
        'spin-slow': 'spin-slow 20s linear infinite',
        'spin-reverse': 'spin-reverse 15s linear infinite',
        shimmer: 'shimmer 3s linear infinite',
        'pulse-glow': 'pulse-glow 3s ease-in-out infinite',
        'slide-up': 'slide-up 0.6s ease-out forwards',
        'slide-in-right': 'slide-in-right 0.6s ease-out forwards',
        'fade-in': 'fade-in 0.5s ease-out forwards',
        'scale-in': 'scale-in 0.5s ease-out forwards',
        'nebula-1': 'nebula-drift-1 20s ease-in-out infinite',
        'nebula-2': 'nebula-drift-2 25s ease-in-out infinite',
        'nebula-3': 'nebula-drift-3 30s ease-in-out infinite',
        'gradient-shift': 'gradient-shift 6s ease infinite',
        'hero-ring-spin': 'hero-ring-spin 9s linear infinite',
        'hero-orb-float': 'hero-orb-float 4s ease-in-out infinite',
        'nav-slide-down': 'nav-slide-down 0.3s ease-out forwards',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        'smooth': 'cubic-bezier(0.4, 0, 0.2, 1)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};

export default config;
