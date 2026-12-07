import type { Config } from 'tailwindcss';

/**
 * Design language: "Stage Lights".
 * Warm near-black ink canvas, one signal colour (volt), mint = right, coral = wrong.
 * `primary` -> volt, `secondary` -> ink so legacy class names keep working.
 */
const ink = {
  50: '#F6F5F0',
  100: '#ECEBE5',
  200: '#D5D4CC',
  300: '#B3B2A9',
  400: '#8B8A82',
  500: '#64635C',
  600: '#403F3A',
  700: '#2B2A27',
  800: '#1D1C1A',
  900: '#131211',
  950: '#0B0B0A',
};

const volt = {
  50: '#FBFFE6',
  100: '#F3FFBF',
  200: '#EAFF8C',
  300: '#E0FF59',
  400: '#D6FF3A',
  500: '#C8F52A',
  600: '#B0DB1A',
  700: '#88AB12',
  800: '#667F12',
  900: '#4A5C12',
  950: '#262F06',
};

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  // Difficulty badges build class names dynamically (bg-${color}-100 ...), so keep them out of the purge
  safelist: [
    {
      pattern: /^(bg|text)-(green|blue|yellow|orange|red|gray)-(100|300|800|900\/30)$/,
      variants: ['dark'],
    },
  ],
  darkMode: 'class',
  theme: {
    extend: {
      colors: {
        ink,
        volt,
        primary: volt,
        secondary: ink,
        paper: ink[50],
        success: {
          50: '#E9FFF4',
          100: '#C7FFE3',
          200: '#93F7C6',
          300: '#5FEBA9',
          400: '#3DDC97',
          500: '#22C47E',
          600: '#15A066',
          700: '#137F53',
          800: '#136444',
          900: '#0F5039',
          950: '#042D20',
        },
        warning: {
          50: '#FFF9E6',
          100: '#FFEFB8',
          200: '#FFE285',
          300: '#FFD152',
          400: '#FFBE2E',
          500: '#F5A00F',
          600: '#D97A06',
          700: '#B35A09',
          800: '#8F460F',
          900: '#753A10',
          950: '#431D04',
        },
        error: {
          50: '#FFF0EF',
          100: '#FFDDDB',
          200: '#FFC0BC',
          300: '#FF9892',
          400: '#FF6F69',
          500: '#FF5A5F',
          600: '#E63946',
          700: '#C22A38',
          800: '#A02734',
          900: '#852532',
          950: '#490E16',
        },
        flame: '#FF7A1A',
        iris: '#8B7CFF',
      },
      fontFamily: {
        sans: ['var(--font-body)', 'Inter', 'system-ui', 'sans-serif'],
        display: ['var(--font-display)', 'var(--font-body)', 'system-ui', 'sans-serif'],
        mono: ['var(--font-mono)', 'JetBrains Mono', 'ui-monospace', 'monospace'],
      },
      fontSize: {
        '2xs': ['0.625rem', { lineHeight: '0.75rem' }],
      },
      letterSpacing: {
        tightest: '-0.045em',
      },
      boxShadow: {
        hard: '0 4px 0 0 rgba(0,0,0,0.55)',
        'hard-sm': '0 2px 0 0 rgba(0,0,0,0.55)',
        volt: '0 0 0 1px rgba(214,255,58,0.5), 0 10px 40px -8px rgba(214,255,58,0.35)',
        lift: '0 24px 60px -20px rgba(0,0,0,0.8), 0 0 0 1px rgba(255,255,255,0.06)',
      },
      transitionTimingFunction: {
        spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
        out: 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
      animation: {
        'fade-in': 'fadeIn 0.5s ease-out both',
        'fade-out': 'fadeOut 0.5s ease-in-out',
        'slide-up': 'slideUp 0.5s cubic-bezier(0.16,1,0.3,1) both',
        'slide-down': 'slideDown 0.3s ease-out',
        'scale-in': 'scaleIn 0.25s cubic-bezier(0.16,1,0.3,1) both',
        'spin-slow': 'spin 3s linear infinite',
        'pulse-slow': 'pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        marquee: 'marquee 40s linear infinite',
        'marquee-rev': 'marquee 55s linear infinite reverse',
        shimmer: 'shimmer 2.2s linear infinite',
        shake: 'shake 0.45s cubic-bezier(.36,.07,.19,.97) both',
        pop: 'pop 0.4s cubic-bezier(0.34,1.56,0.64,1) both',
        flicker: 'flicker 1.4s ease-in-out infinite',
        'ping-slow': 'pingSlow 2.4s cubic-bezier(0,0,0.2,1) infinite',
        drift: 'drift 18s ease-in-out infinite',
        float: 'float 6s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: { '0%': { opacity: '0' }, '100%': { opacity: '1' } },
        fadeOut: { '0%': { opacity: '1' }, '100%': { opacity: '0' } },
        slideUp: {
          '0%': { transform: 'translateY(14px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        slideDown: {
          '0%': { transform: 'translateY(-10px)', opacity: '0' },
          '100%': { transform: 'translateY(0)', opacity: '1' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.94)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
        shake: {
          '10%, 90%': { transform: 'translateX(-2px)' },
          '20%, 80%': { transform: 'translateX(4px)' },
          '30%, 50%, 70%': { transform: 'translateX(-7px)' },
          '40%, 60%': { transform: 'translateX(7px)' },
        },
        pop: {
          '0%': { transform: 'scale(0.6)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        flicker: {
          '0%, 100%': { transform: 'scale(1) rotate(-2deg)' },
          '50%': { transform: 'scale(1.12) rotate(3deg)' },
        },
        pingSlow: {
          '75%, 100%': { transform: 'scale(2.2)', opacity: '0' },
        },
        drift: {
          '0%, 100%': { transform: 'translate3d(0,0,0) scale(1)' },
          '50%': { transform: 'translate3d(4%, -6%, 0) scale(1.08)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0)' },
          '50%': { transform: 'translateY(-10px)' },
        },
      },
      spacing: {
        '18': '4.5rem',
        '88': '22rem',
        '100': '25rem',
        '112': '28rem',
        '128': '32rem',
      },
      screens: {
        '3xl': '1600px',
      },
      backdropBlur: {
        '4xl': '72px',
      },
    },
  },
  plugins: [],
};

export default config;
