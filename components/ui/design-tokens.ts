/**
 * Wild Atlas Design Tokens
 * Exact values extracted from Figma designs
 * Do not modify without design review
 */

export const figma = {
  colors: {
    // Primary brand
    brand: {
      primary: '#003729',
      primaryHover: '#004d36',
      primaryLight: '#1e4e3f',
      primaryLighter: '#bbedd9',
      accent: '#e85d04',
    },
    // Neutral
    neutral: {
      white: '#ffffff',
      background: '#fcf9f5',
      surface: '#f6f3ef',
      surfaceHover: '#ebe8e4',
      border: '#e5e2de',
      borderStrong: '#c0c8c3',
      textPrimary: '#1c1c1a',
      textSecondary: '#404945',
      textMuted: '#5c5f5a',
      textDisabled: '#9ca3af',
      placeholder: '#9ca3af',
    },
    // Semantic
    semantic: {
      success: '#16a34a',
      successBg: '#bbedd9',
      successText: '#003729',
      warning: '#eab308',
      warningBg: '#fef3c7',
      warningText: '#92400e',
      info: '#3b82f6',
      infoBg: '#dbeafe',
      infoText: '#1e40af',
      error: '#dc2626',
      errorBg: '#fee2e2',
      errorText: '#991b1b',
      restricted: '#f97316',
      restrictedBg: '#ffedd5',
      restrictedText: '#c2410c',
    },
    // Facets
    facets: {
      NATURE: { bg: '#e4eee9', text: '#1c1c1a', border: '#bbedd9', dot: '#3c7a4a' },
      WATER: { bg: '#dbeafe', text: '#1e40af', border: '#93c5fd', dot: '#2b6e8f' },
      SACRED: { bg: '#fef3c7', text: '#92400e', border: '#fde68a', dot: '#be185d' },
      HERITAGE: { bg: '#fce7f3', text: '#be185d', border: '#fbcfe8', dot: '#b45309' },
      INDUSTRIAL: { bg: '#f3f4f6', text: '#374151', border: '#d1d5db', dot: '#374151' },
      URBAN: { bg: '#e0e7ff', text: '#312e81', border: '#c7d2fe', dot: '#312e81' },
      DARK_HISTORY: { bg: '#f5f5f4', text: '#44403c', border: '#e7e5e4', dot: '#44403c' },
    },
    // Access statuses
    access: {
      OPEN: { bg: '#bbedd9', text: '#003729', dot: '#16a34a', border: '#bbedd9' },
      SEASONAL: { bg: '#fef3c7', text: '#92400e', dot: '#eab308', border: '#dee0da' },
      PERMIT: { bg: '#ffedd5', text: '#c2410c', dot: '#f97316', border: '#ffedd5' },
      RESTRICTED: { bg: '#fee2e2', text: '#991b1b', dot: '#dc2626', border: '#fee2e2' },
      CLOSED: { bg: '#f3f4f6', text: '#374151', dot: '#6b7280', border: '#f3f4f6' },
    },
  },
  typography: {
    fontFamilies: {
      sans: 'Inter, system-ui, sans-serif',
      mono: 'Space Mono, monospace',
      tamil: 'Noto Sans Tamil, sans-serif',
    },
    fontSizes: {
      xs: '10px',
      sm: '11px',
      base: '12px',
      md: '13px',
      lg: '14px',
      xl: '16px',
      '2xl': '18px',
      '3xl': '20px',
      '4xl': '24px',
      '5xl': '28px',
      '6xl': '36px',
    },
    fontWeights: {
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
    },
    lineHeights: {
      tight: '1',
      snug: '1.25',
      normal: '1.5',
      relaxed: '1.625',
    },
    letterSpacing: {
      tight: '-0.4px',
      normal: '0',
      wide: '0.55px',
      wider: '0.6px',
      widest: '0.72px',
      widest2: '0.88px',
    },
  },
  spacing: {
    0: '0',
    1: '4px',
    2: '8px',
    3: '12px',
    4: '16px',
    5: '20px',
    6: '24px',
    8: '32px',
    10: '40px',
    12: '48px',
    16: '64px',
  },
  borderRadius: {
    none: '0',
    sm: '2px',
    md: '4px',
    lg: '8px',
    xl: '12px',
    '2xl': '16px',
    full: '9999px',
    pill: '12px',
  },
  shadows: {
    sm: '0px 1px 1px rgba(0,0,0,0.05)',
    md: '0px 4px 6px -1px rgba(0,0,0,0.1), 0px 2px 4px -2px rgba(0,0,0,0.1)',
    lg: '0px 10px 15px -3px rgba(0,0,0,0.1), 0px 4px 6px -2px rgba(0,0,0,0.05)',
    xl: '0px 20px 25px -5px rgba(0,0,0,0.1), 0px 8px 10px -6px rgba(0,0,0,0.1)',
    inner: 'inset 0px 2px 4px rgba(0,0,0,0.05)',
  },
  transitions: {
    fast: '150ms ease',
    normal: '200ms ease',
    slow: '300ms ease',
  },
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1440px',
  },
  zIndex: {
    base: 0,
    dropdown: 10,
    sticky: 20,
    fixed: 30,
    modal: 40,
    popover: 50,
    tooltip: 60,
  },
  layout: {
    maxWidth: '1440px',
    headerHeight: '56px',
    headerHeightMobile: '56px',
  },
};