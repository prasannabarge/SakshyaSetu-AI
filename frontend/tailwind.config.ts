import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      spacing: {
        '4.5': '1.125rem',
      },
      fontFamily: {
        sans: ['"Inter"', 'system-ui', '-apple-system', 'BlinkMacSystemFont', '"Segoe UI"', 'sans-serif'],
        display: ['"Plus Jakarta Sans"', '"Inter"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        hero: ['var(--text-hero)', { lineHeight: '1.06', letterSpacing: '-0.03em' }],
        page: ['var(--text-page)', { lineHeight: '1.15', letterSpacing: '-0.025em' }],
        section: ['var(--text-section)', { lineHeight: '1.18', letterSpacing: '-0.02em' }],
        'card-title': ['var(--text-card)', { lineHeight: '1.3', letterSpacing: '-0.015em' }],
        body: ['var(--text-body)', { lineHeight: '1.65' }],
        nav: ['var(--text-nav)', { lineHeight: '1.4' }],
        support: ['var(--text-support)', { lineHeight: '1.6' }],
        label: ['var(--text-label)', { lineHeight: '1.4' }],
        meta: ['var(--text-meta)', { lineHeight: '1.45' }],
      },
      colors: {
        void: 'var(--bg-void)',
        canvas: 'var(--bg-canvas)',
        surface: {
          DEFAULT: 'var(--bg-surface)',
          elevated: 'var(--bg-elevated)',
          subtle: 'var(--bg-subtle)',
          muted: 'var(--bg-muted)',
        },
        header: 'var(--bg-header)',
        sidebar: 'var(--bg-sidebar)',
        ink: {
          DEFAULT: 'var(--ink-primary)',
          secondary: 'var(--ink-secondary)',
          muted: 'var(--ink-muted)',
          subtle: 'var(--ink-subtle)',
        },
        border: {
          DEFAULT: 'var(--border-default)',
          strong: 'var(--border-strong)',
          glow: 'var(--border-glow)',
        },
        accent: {
          DEFAULT: 'var(--accent-primary)',
          hover: 'var(--accent-hover)',
          bright: 'var(--accent-bright)',
          subtle: 'var(--accent-subtle)',
          border: 'var(--accent-border)',
        },
        violet: {
          neon: 'var(--neon-violet)',
          subtle: 'var(--neon-violet-subtle)',
          border: 'var(--neon-violet-border)',
        },
        teal: {
          DEFAULT: 'var(--teal-primary)',
          bright: 'var(--teal-bright)',
          subtle: 'var(--teal-subtle)',
          border: 'var(--teal-border)',
        },
        status: {
          verified: 'var(--status-verified)',
          'verified-bg': 'var(--status-verified-bg)',
          'verified-border': 'var(--status-verified-border)',
          warning: 'var(--status-warning)',
          'warning-bg': 'var(--status-warning-bg)',
          'warning-border': 'var(--status-warning-border)',
          danger: 'var(--status-danger)',
          'danger-bg': 'var(--status-danger-bg)',
          'danger-border': 'var(--status-danger-border)',
          info: 'var(--status-info)',
          'info-bg': 'var(--status-info-bg)',
          'info-border': 'var(--status-info-border)',
        },
      },
      boxShadow: {
        xs: 'var(--shadow-xs)',
        card: 'var(--shadow-card)',
        'card-hover': 'var(--shadow-card-hover)',
        elevated: 'var(--shadow-elevated)',
      },
    },
  },
  plugins: [],
};

export default config;
