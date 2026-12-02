/**
 * Design tokens extracted from Figma designs
 * Exact values from Figma for pixel-perfect implementation
 */

export const colors = {
  // Background colors
  bg: '#fcf9f5',
  bgSecondary: '#f6f3ef',
  bgCard: '#ffffff',
  bgCardHover: '#f6f3ef',
  bgInput: '#ffffff',
  bgChip: '#f0edea',
  bgChipSelected: '#bbedd9',
  bgChipActive: '#003729',
  bgModalOverlay: 'rgba(28,28,26,0.4)',
  bgModal: '#ffffff',
  bgDropdown: '#f6f3ef',
  
  // Text colors
  textPrimary: '#1c1c1a',
  textSecondary: '#5c5f5a',
  textMuted: '#c0c8c3',
  textInverse: '#fcf9f5',
  textLink: '#e85d04',
  textWhite: '#ffffff',
  
  // Border colors
  border: '#e5e2de',
  borderDark: '#c0c8c3',
  borderInput: '#c0c8c3',
  
  // Primary colors
  primary: '#003729',
  primaryDark: '#1e4e3f',
  primaryLight: '#bbedd9',
  
  // Status colors
  statusOpen: '#16a34a',
  statusOpenBg: '#bbedd9',
  statusOpenText: '#003729',
  statusSeasonal: '#eab308',
  statusSeasonalBg: '#fef3c7',
  statusSeasonalText: '#92400e',
  statusPermit: '#f97316',
  statusPermitBg: '#ffedd5',
  statusPermitText: '#c2410c',
  statusRestricted: '#dc2626',
  statusRestrictedBg: '#fee2e2',
  statusRestrictedText: '#991b1b',
  statusClosed: '#6b7280',
  statusClosedBg: '#f3f4f6',
  statusClosedText: '#374151',
  
  // Facet colors
  facetWater: '#2b6e8f',
  facetWaterBg: '#dbeafe',
  facetNature: '#3c7a4a',
  facetNatureBg: '#dcfce7',
  facetSacred: '#be185d',
  facetSacredBg: '#fce7f3',
  facetHeritage: '#b45309',
  facetHeritageBg: '#fef3c7',
  facetIndustrial: '#374151',
  facetIndustrialBg: '#f3f4f6',
  facetUrban: '#312e81',
  facetUrbanBg: '#e0e7ff',
  facetDarkHistory: '#44403c',
  facetDarkHistoryBg: '#f5f5f4',
  
  // Chip colors
  chipBase: '#f6f3ef',
  chipSelected: '#bbedd9',
  chipActive: '#003729',
  chipFilterActive: '#1e4e3f',
  chipFilterSelected: '#e4eee9',
  
  // Shadow colors
  shadowLight: 'rgba(0,0,0,0.05)',
  shadowMedium: 'rgba(0,0,0,0.1)',
  shadowHeavy: 'rgba(0,0,0,0.1)',
  
  // Map colors
  mapBg: '#ebe8e4',
  mapTileOverlay: 'rgba(252,249,245,0.95)',
  pinOpen: '#16a34a',
  pinSeasonal: '#eab308',
  pinPermit: '#f97316',
  pinRestricted: '#dc2626',
  pinClosed: '#6b7280',
  pinTrending: '#8b5cf6',
} as const;

export const typography = {
  fontFamilies: {
    sans: 'Inter, system-ui, sans-serif',
    mono: 'Space Mono, monospace',
    tamil: 'Noto Sans Tamil, sans-serif',
  },
  fontSizes: {
    xs: '10px',
    sm: '11px',
    base: '12px',
    md: '14px',
    lg: '15px',
    xl: '16px',
    '2xl': '17px',
    '3xl': '20px',
    '4xl': '24px',
  },
  fontWeights: {
    regular: 400,
    medium: 500,
    semiBold: 600,
    bold: 700,
  },
  lineHeights: {
    tight: '15px',
    base: '16px',
    relaxed: '22px',
    loose: '24px',
    xl: '28px',
    xxl: '30px',
    xxxl: '32px',
  },
  letterSpacing: {
    tight: '-0.5px',
    normal: '0',
    wide: '0.3px',
    wider: '0.6px',
    widest: '0.88px',
    tracking: '1px',
    trackingWide: '1.2px',
  },
} as const;

export const spacing = {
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
} as const;

export const borderRadius = {
  none: '0',
  sm: '2px',
  base: '4px',
  md: '4px', // 4px in Figma
  lg: '8px',
  xl: '12px',
  full: '9999px',
} as const;

export const shadows = {
  card: '0px 1px 2px 0px rgba(0,0,0,0.05)',
  cardHover: '0px 4px 6px -1px rgba(0,0,0,0.1), 0px 2px 4px -2px rgba(0,0,0,0.1)',
  modal: '0px 20px 25px -5px rgba(0,0,0,0.1), 0px 8px 10px -6px rgba(0,0,0,0.1)',
  button: '0px 1px 1px rgba(0,0,0,0.05)',
  input: '0px 1px 1px rgba(0,0,0,0.05)',
  pin: '0px 0px 0px 4px white, 0px 20px 25px -5px rgba(0,0,0,0.1), 0px 8px 10px -6px rgba(0,0,0,0.1)',
  mapContainer: 'inset 0px 2px 4px 0px rgba(0,0,0,0.05)',
} as const;

export const transitions = {
  fast: '150ms ease',
  base: '200ms ease',
  slow: '300ms ease',
} as const;

export const zIndex = {
  dropdown: 10,
  sticky: 20,
  modal: 40,
  popover: 50,
  toast: 60,
  tooltip: 70,
} as const;

export const breakpoints = {
  sm: '640px',
  md: '768px',
  lg: '1024px',
  xl: '1280px',
  '2xl': '1440px',
} as const;

export const containerWidth = '1440px';

export const headerHeight = '56px';
export const headerPadding = '48px';
export const panelWidth = '420px';
export const mapMinHeight = '420px';
export const resultCardHeight = '576px';
export const previewCardWidth = '80px';
export const previewCardHeight = '96px';
export const thumbnailSize = '96px';

export const pinSize = {
  small: '28px',
  medium: '32px',
  large: '40px',
  focal: '56px',
} as const;

export const chipSizes = {
  small: '28px',
  medium: '32px',
  large: '44px',
  activeIndicator: '6px',
  activeIndicatorLarge: '8px',
} as const;

// Exact Figma measurements
export const figma = {
  // Search page
  searchHeaderHeight: '56px',
  searchInputHeight: '56px', // 48px py-12 + 4px border
  searchInputPadding: '24px',
  queryHeaderPadding: '24px',
  queryHeaderGap: '8px',
  filterChipsGap: '8px',
  filterChipsMargin: '8px',
  resultsCountHeight: '54px',
  sortBarHeight: '40px',
  resultCardPadding: '16px',
  resultCardGap: '16px',
  resultCardThumbnailSize: '96px',
  resultCardThumbnailBorderRadius: '4px',
  resultCardContentGap: '16px',
  resultCardMetaGap: '6px',
  resultCardDividerMargin: '12px',
  resultCardFooterPadding: '8px 10px',
  resultCardFooterGap: '6px',
  
  // Map sidebar
  mapContainerBorderRadius: '8px',
  mapContainerPadding: '16px',
  mapMinHeight: '420px',
  mapHeaderGap: '8px',
  mapFooterGap: '4px',
  mapFooterPadding: '6px',
  mapCompassSize: '28px',
  mapCoordinatesGap: '8px',
  mapCoordinatesPadding: '6px',
  
  // Filter modal
  modalWidth: '580px',
  modalMaxHeight: '744px',
  modalHeaderPadding: '32px 10px',
  modalTitleRowHeight: '82px',
  modalSectionGap: '32px',
  modalSectionPadding: '16px',
  modalFooterPadding: '24px 32px',
  modalButtonHeight: '48px',
  modalButtonMinWidth: '140px',
  
  // Result cards
  placePreviewCardWidth: '420px', // 7 cols
  placePreviewThumbnailWidth: '80px',
  placePreviewThumbnailHeight: '96px',
  placePreviewThumbnailBorderRadius: '2px',
  placePreviewContentGap: '12px',
  placePreviewTitleGap: '7.5px',
  placePreviewMetricGap: '12px',
  placePreviewFacetGap: '6px',
  
  // Filter modal (alternative token aliases)
  filterModalWidth: '580px',
  filterModalMaxHeight: '744px',
  filterHeaderHeight: '82px',
  filterContentPadding: '32px 16px',
  filterItemGap: '8px',
  filterRadioGroupGap: '4px',
  filterRadioPadding: '60px 10px', // pl/pr
  filterChipsPadding: '12px 10px',
  filterNotePadding: '16px',
  filterFooterPadding: '24px 32px',
  filterButtonHeight: '48px',
  filterButtonMinWidth: '140px',
  
  // Place detail
  placeDetailHeaderHeight: '56px',
  placeDetailMapHeight: '1049px',
  placeDetailThumbnailSize: '96px',
  placeDetailThumbnailBorderRadius: '2px',
  placeDetailPinSize: '32px',
  placeDetailPinFocalSize: '56px',
  placeDetailPinFlagHeight: '15px',
  placeDetailActionButtonHeight: '44px',
  placeDetailActionButtonMinWidth: '140px',
  
  // Header
  headerHeight: '56px',
  headerPadding: '48px',
  logoSize: '32px',
  logoWidth: '182.86px',
  navGap: '24px',
  navLinkPadding: '4px',
  navActiveBorder: '5px',
  
  // Footer
  footerHeight: '80px',
  footerPadding: '33px 32px',
  
  // Split view
  splitGap: '24px',
  leftColumnWidth: '58.33%', // 7/12
  rightColumnWidth: '41.67%', // 5/12
  
  // Cards
  cardPadding: '14px',
  cardGap: '12px',
  cardThumbnailWidth: '80px',
  cardThumbnailHeight: '96px',
  cardThumbnailBorderRadius: '2px',
  cardTitleGap: '7.5px',
  cardMetricGap: '12px',
  cardFacetGap: '6px',
  cardFooterPadding: '14px',
  
  // Filter chips
  baseTownChipWidth: '672px',
  baseTownChipPadding: '16px 8px',
  distanceChipPadding: '14px 6px',
  filterChipPadding: '14px 6px',
  mapStyleTogglePadding: '4px',
  mapStyleButtonPadding: '10px 4px',
  
  // Quick category pills
  quickPillHeight: '42px',
  quickPillPadding: '10px 4px',
  
  // Panel header
  panelHeaderGap: '12px',
  panelHeaderPadding: '16px',
  metadataStripGap: '8px',
  
  // Archive field guidance
  guidanceBoxPadding: '16px',
  guidanceIconSize: '15.33px',
  guidanceGap: '12px',
  
  // Map footer coordinates
  coordinateGridGap: '8px',
  coordinateGridPadding: '6px',
  
  // Floating compass
  compassSize: '28px',
  compassGap: '4px',
  compassTop: '12px',
  compassRight: '12px',
  
  // Modal overlay
  modalOverlayBlur: '2px',
  modalOverlayInset: '56px 0 81px 0',
  
  // Buttons
  buttonPrimaryHeight: '44px',
  buttonSecondaryHeight: '44px',
  buttonIconSize: '44px',
  buttonSmallHeight: '32px',
  buttonMediumHeight: '40px',
  buttonLargeHeight: '48px',
  
  // Input
  inputHeight: '56px',
  inputPadding: '24px',
  inputIconSize: '15px',
  inputClearSize: '9.33px',
  
  // Chips
  chipHeight: '32px',
  chipPadding: '6px 4px',
  chipBorderRadius: '12px',
  chipIconSize: '13.5px',
  chipRemoveSize: '8.16px',
  chipFontSize: '11px',
  chipFontWeight: 600,
  
  // Status badges
  badgeHeight: '24px',
  badgePadding: '2px 8px',
  badgeBorderRadius: '2px',
  badgeIndicatorSize: '6px',
  badgeIndicatorLarge: '8px',
  
  // Radio buttons
  radioWidth: '121px',
  radioHeight: '40px',
  radioPadding: '10px',
  
  // Checkbox chips
  facetChipWidth: 'auto',
  facetChipHeight: '36px',
  facetChipPadding: '10px 12px',
  facetChipBorderRadius: '4px',
  facetChipCheckSize: '11.93px',
} as const;

export default {
  colors,
  typography,
  spacing,
  borderRadius,
  shadows,
  transitions,
  zIndex,
  breakpoints,
  containerWidth,
  headerHeight,
  headerPadding,
  panelWidth,
  mapMinHeight,
  resultCardHeight,
  previewCardWidth,
  previewCardHeight,
  thumbnailSize,
  pinSize,
  chipSizes,
  figma,
};