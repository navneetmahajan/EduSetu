import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // shadcn semantic colors (CSS variable references)
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        card: {
          DEFAULT: 'var(--card)',
          foreground: 'var(--card-foreground)',
        },
        popover: {
          DEFAULT: 'var(--popover)',
          foreground: 'var(--popover-foreground)',
        },
        primary: {
          DEFAULT: 'var(--primary)',
          foreground: 'var(--primary-foreground)',
        },
        secondary: {
          DEFAULT: 'var(--secondary)',
          foreground: 'var(--secondary-foreground)',
        },
        muted: {
          DEFAULT: 'var(--muted)',
          foreground: 'var(--muted-foreground)',
        },
        accent: {
          DEFAULT: 'var(--accent)',
          foreground: 'var(--accent-foreground)',
        },
        destructive: {
          DEFAULT: 'var(--destructive)',
          foreground: 'var(--destructive-foreground)',
        },
        border: 'var(--border)',
        input: 'var(--input)',
        ring: 'var(--ring)',
        sidebar: {
          DEFAULT: 'var(--sidebar)',
          foreground: 'var(--sidebar-foreground)',
          primary: 'var(--sidebar-primary)',
          'primary-foreground': 'var(--sidebar-primary-foreground)',
          accent: 'var(--sidebar-accent)',
          'accent-foreground': 'var(--sidebar-accent-foreground)',
          border: 'var(--sidebar-border)',
          ring: 'var(--sidebar-ring)',
        },
        // EduSetu brand colors
        'es-primary': {
          900: '#0F1F33',
          800: '#1E3A5F',
          700: '#2A5080',
          600: '#3668A0',
          500: '#4A82BF',
          100: '#E6EEF7',
          50:  '#F2F6FB',
        },
        'es-secondary': {
          800: '#085041',
          700: '#0D7C5F',
          600: '#10936F',
          500: '#14B88C',
          100: '#E1F5EE',
          50:  '#F0FAF5',
        },
        'es-accent': {
          800: '#7A5800',
          700: '#B88400',
          600: '#D4940A',
          500: '#E8A81A',
          100: '#FFF4D6',
          50:  '#FFFAEB',
        },
        'es-danger': {
          800: '#712B13',
          700: '#C04420',
          600: '#E85D3A',
          500: '#F07A5C',
          100: '#FAECE7',
          50:  '#FDF5F2',
        },
        'es-neutral': {
          950: '#1A1A18',
          900: '#2C2C2A',
          800: '#3D3D3A',
          700: '#5F5E5A',
          600: '#6B6B66',
          500: '#888780',
          400: '#A5A49E',
          300: '#C5C4BE',
          200: '#E8E6E0',
          100: '#F3F1EC',
          50:  '#FAFAF8',
        },
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
        'es-sm':   '4px',
        'es-md':   '8px',
        'es-lg':   '12px',
        'es-xl':   '16px',
        'es-full': '9999px',
      },
      boxShadow: {
        'es-xs': '0 1px 2px rgba(0,0,0,0.05)',
        'es-sm': '0 1px 3px rgba(0,0,0,0.08), 0 1px 2px rgba(0,0,0,0.04)',
        'es-md': '0 4px 6px rgba(0,0,0,0.06), 0 2px 4px rgba(0,0,0,0.04)',
        'es-lg': '0 10px 15px rgba(0,0,0,0.08), 0 4px 6px rgba(0,0,0,0.04)',
        'es-xl': '0 20px 25px rgba(0,0,0,0.08), 0 8px 10px rgba(0,0,0,0.04)',
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        heading: ['var(--font-inter)', 'system-ui', 'sans-serif'],
        body:    ['var(--font-inter)', 'system-ui', 'sans-serif'],
        mono:    ['var(--font-mono)', 'JetBrains Mono', 'monospace'],
      },
      keyframes: {
        'accordion-down': {
          from: { height: '0' },
          to: { height: 'var(--radix-accordion-content-height)' },
        },
        'accordion-up': {
          from: { height: 'var(--radix-accordion-content-height)' },
          to: { height: '0' },
        },
      },
      animation: {
        'accordion-down': 'accordion-down 0.2s ease-out',
        'accordion-up': 'accordion-up 0.2s ease-out',
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
