/**
 * Wild Atlas Revamped Design Tokens
 * Award-winning UI exploration for riders and travelers
 * Developed by senior and junior designers
 * 
 * This token file introduces a richer, more exploration visual language
 * while maintaining the core brand identity and all existing UX functionality.
 */

export const figma = {
  colors: {
    // Primary brand - kept from original, represents the heart of exploration
    brand: {
      primary: '#153e31',
      primaryHover: '#0e2c22',
      primaryLight: '#1e4e3f',
      primaryLighter: '#e1ede7',
      accent: '#c45a28',
      // New adventurous accents
      adventurousOrange: '#e87947',
      adventurousOrangeHover: '#d56e3b',
      adventurousOrangeLight: '#f4a279',
      deepExplorerBlue: '#2a3a5c',
      deepExplorerBlueHover: '#1e2d4a',
      deepExplorerBlueLight: '#3d5a8c',
      trailBlazerYellow: '#f6c54d',
      trailBlazerYellowHover: '#e5b53d',
      trailBlazerYellowLight: '#fdf6ec',
    },
    // Neutral - refined and expanded
    neutral: {
      white: '#ffffff',
      background: '#faf8f4',
      surface: '#f2efe9',
      surfaceHover: '#eae6de',
      border: '#e6e1d8',
      borderStrong: '#cfc9bd',
      textPrimary: '#181917',
      textSecondary: '#41453f',
      textMuted: '#525650',
      textDisabled: '#7d8179',
      placeholder: '#7d8179',
      // New refined neutrals for depth
      paper: '#ffffff',
      divider: '#d0d0d0',
    },
    // Semantic - enriched with adventurous variants
    semantic: {
      success: '#1d7a4c',
      successBg: '#e3f1e8',
      successText: '#145335',
      successBorder: '#c5decb',
      warning: '#c98212',
      warningBg: '#fbf1dc',
      warningText: '#855108',
      warningBorder: '#f0dba8',
      info: '#2b6cb0',
      infoBg: '#e6eff8',
      infoText: '#1e4976',
      infoBorder: '#c3d8ee',
      error: '#c53924',
      errorBg: '#fbe9e5',
      errorText: '#8e2c1b',
      errorBorder: '#f2c6bc',
      restricted: '#c53924',
      restrictedBg: '#fbe9e5',
      restrictedText: '#8e2c1b',
      restrictedBorder: '#f2c6bc',
      // New semantic for exploration
      exploration: '#e87947',
      explorationBg: '#fff4f0',
      explorationText: '#c45a28',
    },
    // Facets - kept and refined with new backgrounds
    facets: {
      NATURE: { bg: '#e5f0e8', text: '#1f4d2e', border: '#c5decb', dot: '#2e6f40' },
      WATER: { bg: '#e4eff7', text: '#1d4f73', border: '#c0d9ec', dot: '#266b96' },
      SACRED: { bg: '#faeedb', text: '#7d4a13', border: '#edd4ab', dot: '#a86419' },
      HERITAGE: { bg: '#f5e8ef', text: '#6e3252', border: '#e5c6d8', dot: '#8a3e67' },
      INDUSTRIAL: { bg: '#eeece6', text: '#45433c', border: '#d9d5cc', dot: '#5c5a52' },
      URBAN: { bg: '#e9edf5', text: '#2e3d59', border: '#cad3e5', dot: '#425578' },
      DARK_HISTORY: { bg: '#efece8', text: '#4a3d39', border: '#dcd6cf', dot: '#614f49' },
      // New exploration facet
      EXPLORATION: { bg: '#fff4f0', text: '#e87947', border: '#e87947', dot: '#c45a28' },
    },
    // Access statuses - refined
    access: {
      OPEN: { bg: '#e3f1e8', text: '#145335', dot: '#1d7a4c', border: '#bddcc8' },
      SEASONAL: { bg: '#fbf1dc', text: '#855108', dot: '#c98212', border: '#f0dba8' },
      PERMIT: { bg: '#e6eff8', text: '#1e4976', dot: '#2b6cb0', border: '#c3d8ee' },
      RESTRICTED: { bg: '#fbe9e5', text: '#8e2c1b', dot: '#c53924', border: '#f2c6bc' },
      CLOSED: { bg: '#eceae4', text: '#4a4d48', dot: '#747872', border: '#d7d4cc' },
    },
  },
  typography: {
    fontFamilies: {
      display: 'Fraunces, Georgia, serif',
      sans: 'Inter, system-ui, sans-serif',
      mono: 'JetBrains Mono, ui-monospace, monospace',
      tamil: 'Noto Sans Tamil, sans-serif',
    },
    fontSizes: {
      xs: '11px',
      sm: '12px',
      base: '14px',
      md: '15px',
      lg: '16px',
      xl: '18px',
      '2xl': '20px',
      '3xl': '24px',
      '4xl': '28px',
      '5xl': '32px',
      '6xl': '40px',
      '7xl': '48px',
      '8xl': '56px',
    },
    fontWeights: {
      normal: 400,
      medium: 500,
      semibold: 600,
      bold: 700,
      // New weights for display
      extrabold: 800,
      black: 900,
    },
    lineHeights: {
      tight: '1.15',
      snug: '1.3',
      normal: '1.55',
      relaxed: '1.7',
      // New line heights for display
      displayTight: '1.2',
      displayLoose: '1.3',
    },
    letterSpacing: {
      tight: '-0.02em',
      normal: '0',
      wide: '0.02em',
      wider: '0.04em',
      widest: '0.06em',
      widest2: '0.08em',
      // New letter spacing for display
      displayWide: '-0.01em',
      displayWider: '0.01em',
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
    // New spacing for hero/complex sections
    20: '80px',
    24: '96px',
  },
  borderRadius: {
    none: '0',
    sm: '6px',
    md: '8px',
    lg: '10px',
    xl: '14px',
    '2xl': '16px',
    full: '9999px',
    pill: '9999px',
    // New rounded values for adventurous UI
    heroic: '20px',
    card: '12px',
    compact: '4px',
  },
  shadows: {
    sm: '0 1px 2px rgba(21,62,49,0.04), 0 1px 1px rgba(24,25,23,0.03)',
    md: '0 4px 12px -2px rgba(21,62,49,0.08), 0 2px 4px -2px rgba(24,25,23,0.04)',
    lg: '0 12px 28px -6px rgba(21,62,49,0.12), 0 4px 10px -2px rgba(24,25,23,0.05)',
    xl: '0 20px 44px -10px rgba(21,62,49,0.16), 0 8px 16px -4px rgba(24,25,23,0.06)',
    inner: 'inset 0 2px 4px rgba(21,62,49,0.05)',
    // New elevated shadows for award-winning UI
    elevation: '0 4px 20px rgba(0,0,0,0.08)',
    elevationStrong: '0 8px 32px rgba(0,0,0,0.12)',
    float: '0 10px 40px rgba(0,0,0,0.1)',
    floatStrong: '0 20px 60px rgba(0,0,0,0.15)',
    // Adventurous shadow (orange glow for CTA)
    adventurous: '0 4px 20px rgba(232, 121, 71, 0.3)',
    adventurousStrong: '0 8px 30px rgba(232, 121, 71, 0.4)',
  },
  transitions: {
    fast: '160ms cubic-bezier(0.22, 1, 0.36, 1)',
    normal: '220ms cubic-bezier(0.22, 1, 0.36, 1)',
    slow: '320ms cubic-bezier(0.22, 1, 0.36, 1)',
    // New transitions for delightful interactions
    bounce: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
    elastic: 'cubic-bezier(0.68, -0.55, 0.27, 1.55)',
  },
  breakpoints: {
    sm: '640px',
    md: '768px',
    lg: '1024px',
    xl: '1280px',
    '2xl': '1440px',
    '3xl': '1536px',
  },
  zIndex: {
    base: 0,
    dropdown: 10,
    sticky: 20,
    fixed: 30,
    modal: 40,
    popover: 50,
    tooltip: 60,
    // New z-index for layered adventurous UI
    hero: 70,
    cardOverlay: 80,
    tooltipNew: 70,
  },
  layout: {
    maxWidth: '1680px',
    headerHeight: '64px',
    headerHeightMobile: '60px',
    // New layout constants for adventurous UI
    heroHeight: '600px',
    heroHeightMobile: '400px',
    sectionPadding: '80px 0',
    sectionPaddingMobile: '40px 0',
  },
};