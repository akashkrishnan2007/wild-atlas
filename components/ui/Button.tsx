'use client';

import { forwardRef, ButtonHTMLAttributes } from 'react';
import { figma } from './design-tokens';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'radio' | 'radio-active' | 'chip' | 'chip-selected' | 'chip-filter' | 'filter-active' | 'filter-btn' | 'adventure' | 'social' | 'load-more' | 'nav' | 'back';
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'icon-sm' | 'icon-md' | 'icon-lg' | 'filter-btn' | 'modal-btn';
  loading?: boolean;
  selected?: boolean;
  pill?: boolean;
}

// Base button styles without pseudo-elements, hover states defined via class names
const buttonBaseStyles: Record<string, React.CSSProperties> = {
  primary: {
    backgroundColor: '#153e31',
    color: '#faf8f4',
    border: 'none',
    borderRadius: '10px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '13px',
    lineHeight: '18px',
    letterSpacing: '0.02em',
    padding: '10px 22px',
    height: '44px',
    minWidth: '140px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
    boxShadow: '0 1px 2px rgba(21,62,49,0.08)',
  },
  secondary: {
    backgroundColor: '#f2efe9',
    color: '#181917',
    border: '1px solid #e6e1d8',
    borderRadius: '10px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '13px',
    lineHeight: '18px',
    letterSpacing: '0.01em',
    padding: '8px 14px',
    height: '40px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  outline: {
    backgroundColor: '#ffffff',
    color: '#181917',
    border: '1px solid #e6e1d8',
    borderRadius: '10px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '13px',
    lineHeight: '18px',
    letterSpacing: '0.01em',
    padding: '8px 14px',
    height: '40px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  ghost: {
    backgroundColor: 'transparent',
    color: '#525650',
    border: 'none',
    borderRadius: '8px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.03em',
    textDecoration: 'underline',
    textDecorationThickness: '1px',
    textUnderlineOffset: '3px',
    padding: '4px 10px',
    height: '32px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  danger: {
    backgroundColor: '#c53924',
    color: '#ffffff',
    border: 'none',
    borderRadius: '10px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '13px',
    lineHeight: '18px',
    letterSpacing: '0.02em',
    padding: '10px 22px',
    height: '44px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
    boxShadow: '0 1px 3px rgba(197, 57, 36, 0.12)',
  },
  radio: {
    backgroundColor: '#f2efe9',
    color: '#525650',
    border: 'none',
    borderRadius: '8px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '10px 48px',
    height: '40px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  'radio-active': {
    backgroundColor: '#153e31',
    color: '#faf8f4',
    border: 'none',
    borderRadius: '8px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '10px 48px',
    height: '40px',
    cursor: 'pointer',
    boxShadow: '0 1px 3px rgba(21,62,49,0.12)',
  },
  chip: {
    backgroundColor: '#f2efe9',
    color: '#525650',
    border: '1px solid #e6e1d8',
    borderRadius: '9999px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '6px 14px',
    height: '34px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  'chip-selected': {
    backgroundColor: '#e1ede7',
    color: '#153e31',
    border: '1px solid #b9d6c8',
    borderRadius: '9999px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '6px 14px',
    height: '34px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  'chip-filter': {
    backgroundColor: '#f2efe9',
    color: '#41453f',
    border: '1px solid #e6e1d8',
    borderRadius: '6px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '10px',
    lineHeight: '14px',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    padding: '2px 8px',
    height: '22px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    cursor: 'default',
  },
  'filter-active': {
    backgroundColor: '#153e31',
    color: '#faf8f4',
    border: '1px solid #153e31',
    borderRadius: '10px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '8px 16px',
    height: '40px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  'filter-btn': {
    backgroundColor: '#ffffff',
    color: '#181917',
    border: '1px solid #e6e1d8',
    borderRadius: '10px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    padding: '8px 16px',
    height: '40px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    cursor: 'pointer',
    boxShadow: '0 1px 2px rgba(21,62,49,0.04)',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  'modal-btn': {
    backgroundColor: '#153e31',
    color: '#faf8f4',
    border: 'none',
    borderRadius: '10px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '13px',
    lineHeight: '18px',
    letterSpacing: '0.02em',
    padding: '12px 24px',
    height: '48px',
    minWidth: '140px',
    cursor: 'pointer',
    boxShadow: '0 2px 6px rgba(21,62,49,0.14)',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  'icon-sm': {
    width: '30px',
    height: '30px',
    padding: 0,
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  'icon-md': {
    width: '36px',
    height: '36px',
    padding: 0,
    borderRadius: '8px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  'icon-lg': {
    width: '44px',
    height: '44px',
    padding: 0,
    borderRadius: '10px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // NEW: Adventurous CTA button
  adventure: {
    fontFamily: 'Fraunces, Georgia, serif',
    fontWeight: 700,
    fontSize: '14px',
    lineHeight: '20px',
    letterSpacing: '0.02em',
    padding: '12px 32px',
    height: '52px',
    minWidth: '180px',
    cursor: 'pointer',
    transition: 'all 250ms cubic-bezier(0.34, 1.56, 0.64, 1)',
    position: 'relative',
    overflow: 'hidden',
  },
  // NEW: Social share button
  social: {
    backgroundColor: '#ffffff',
    color: '#181917',
    border: '1px solid #e6e1d8',
    borderRadius: '10px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    padding: '8px 14px',
    height: '40px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  // NEW: Load more button
  'load-more': {
    backgroundColor: '#faf8f4',
    color: '#153e31',
    border: '1px solid #e6e1d8',
    borderRadius: '20px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '11px',
    lineHeight: '14px',
    letterSpacing: '0.06em',
    textTransform: 'uppercase',
    padding: '10px 24px',
    height: '44px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  // NEW: Navigation button
  nav: {
    backgroundColor: 'transparent',
    color: '#153e31',
    border: 'none',
    padding: '6px 12px',
    cursor: 'pointer',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 500,
    fontSize: '11px',
    lineHeight: '14px',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  // NEW: Back button
  back: {
    backgroundColor: 'transparent',
    color: '#525650',
    border: 'none',
    padding: '4px 8px',
    cursor: 'pointer',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 500,
    fontSize: '10px',
    lineHeight: '12px',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ 
    children, 
    variant = 'primary', 
    size = 'md', 
    loading, 
    selected,
    pill = false,
    className = '', 
    disabled, 
    style,
    onClick,
    ...props 
  }, ref) => {
    const baseStyle = buttonBaseStyles[variant] || buttonBaseStyles.primary;
    const isActive = variant === 'radio-active' || variant === 'chip-selected' || variant === 'filter-active';
    
    // Apply pill variant if requested
    const borderRadius = pill ? '9999px' : (baseStyle.borderRadius as string || '10px');
    
    // Build the combined style - base + any additional style props
    const combinedStyle: React.CSSProperties = {
      ...baseStyle,
      ...style,
      borderRadius: typeof borderRadius === 'string' ? borderRadius : String(borderRadius),
      opacity: disabled || loading ? 0.5 : 1,
      cursor: disabled || loading ? 'not-allowed' : baseStyle.cursor,
    };

    return (
      <button
        ref={ref}
        className={className}
        style={combinedStyle}
        disabled={disabled || loading}
        onClick={onClick}
        aria-pressed={selected}
        {...props}
      >
        {loading && (
          <svg className="animate-spin" style={{ width: '16px', height: '16px' }} viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
        )}
        {!loading && children}
      </button>
    );
  }
);

Button.displayName = 'Button';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onClick?: () => void;
  removable?: boolean;
  onRemove?: () => void;
  variant?: 'default' | 'success' | 'warning' | 'info' | 'filter' | 'filter-selected' | 'adventure';
  icon?: React.ReactNode;
  count?: number;
  pill?: boolean;
}

const chipBaseStyles: Record<string, React.CSSProperties> = {
  default: {
    backgroundColor: '#f2efe9',
    color: '#525650',
    border: '1px solid #e6e1d8',
    borderRadius: '9999px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '6px 14px',
    height: '34px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  success: {
    backgroundColor: '#e1ede7',
    color: '#153e31',
    border: '1px solid #b9d6c8',
    borderRadius: '9999px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '6px 14px',
    height: '34px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  warning: {
    backgroundColor: '#fbf1dc',
    color: '#855108',
    border: '1px solid #f0dba8',
    borderRadius: '9999px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '6px 14px',
    height: '34px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  info: {
    backgroundColor: '#e6eff8',
    color: '#1e4976',
    border: '1px solid #c3d8ee',
    borderRadius: '9999px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '6px 14px',
    height: '34px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  filter: {
    backgroundColor: '#f2efe9',
    color: '#41453f',
    border: '1px solid #e6e1d8',
    borderRadius: '6px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '10px',
    lineHeight: '14px',
    letterSpacing: '0.04em',
    textTransform: 'uppercase',
    padding: '2px 8px',
    height: '22px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    cursor: 'default',
  },
  'filter-selected': {
    backgroundColor: '#e1ede7',
    color: '#153e31',
    border: '1px solid #b9d6c8',
    borderRadius: '9999px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.02em',
    padding: '8px 14px',
    height: '36px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
  },
  // NEW: Adventurous chip for place tags
  adventure: {
    background: 'linear-gradient(135deg, #ffe8e0 0%, #f4a279 100%)',
    color: '#c45a28',
    border: '1px solid #e87947',
    borderRadius: '9999px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '11px',
    lineHeight: '14px',
    letterSpacing: '0.03em',
    textTransform: 'uppercase',
    padding: '4px 10px',
    height: '28px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    cursor: 'pointer',
    transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
    boxShadow: '0 1px 4px rgba(232, 121, 71, 0.2)',
  },
};

export function Chip({ 
  label, 
  selected, 
  onClick, 
  removable, 
  onRemove, 
  variant = 'default', 
  icon,
  count,
  pill = false 
}: ChipProps) {
  const styles = chipBaseStyles[variant] || chipBaseStyles.default;
  const isSelected = selected || variant === 'success' || variant === 'filter-selected';
  const borderRadius = pill ? '9999px' : '9999px';
  
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ 
        ...styles, 
        borderRadius: borderRadius,
        backgroundColor: isSelected ? styles.backgroundColor : styles.backgroundColor,
        color: isSelected ? styles.color : styles.color,
        borderColor: isSelected ? styles.borderColor : styles.borderColor,
      }}
      disabled={!onClick}
    >
      {icon && <span style={{ display: 'flex', alignItems: 'center' }}>{icon}</span>}
      <span>{label}</span>
      {count !== undefined && (
        <span style={{ 
          backgroundColor: isSelected ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.7)',
          borderRadius: '9999px',
          padding: '2px 8px',
          fontSize: '10px',
          fontWeight: 600,
          lineHeight: '1',
        }}>
          {count}
        </span>
      )}
      {removable && onRemove && (
        <button
          type="button"
          onClick={(e) => { e.stopPropagation(); onRemove(); }}
          style={{
            marginLeft: '6px',
            padding: '2px',
            borderRadius: '50%',
            backgroundColor: 'transparent',
            border: 'none',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
          aria-label={`Remove ${label}`}
        >
          <svg style={{ width: '12px', height: '12px' }} viewBox="0 0 20 20" fill="currentColor">
            <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
          </svg>
        </button>
      )}
    </button>
  );
}

export interface StatusBadgeProps {
  status: 'OPEN' | 'SEASONAL' | 'PERMIT' | 'RESTRICTED' | 'CLOSED';
  size?: 'sm' | 'md';
}

const statusConfig = {
  OPEN: { 
    bg: '#e3f1e8', 
    text: '#145335', 
    dot: '#1d7a4c', 
    label: 'OPEN',
    borderColor: '#bddcc8',
  },
  SEASONAL: { 
    bg: '#fbf1dc', 
    text: '#855108', 
    dot: '#c98212', 
    label: 'SEASONAL',
    borderColor: '#f0dba8',
  },
  PERMIT: { 
    bg: '#e6eff8', 
    text: '#1e4976', 
    dot: '#2b6cb0', 
    label: 'PERMIT',
    borderColor: '#c3d8ee',
  },
  RESTRICTED: { 
    bg: '#fbe9e5', 
    text: '#8e2c1b', 
    dot: '#c53924', 
    label: 'RESTRICTED',
    borderColor: '#f2c6bc',
  },
  CLOSED: { 
    bg: '#eceae4', 
    text: '#4a4d48', 
    dot: '#747872', 
    label: 'CLOSED',
    borderColor: '#d7d4cc',
  },
};

export function StatusBadge({ status, size = 'md' }: StatusBadgeProps) {
  const config = statusConfig[status];
  const sizes = {
    sm: { padding: '2px 8px', fontSize: '10px', gap: '4px', indicatorSize: '6px' },
    md: { padding: '2px 10px', fontSize: '11px', gap: '6px', indicatorSize: '6px' },
  };
  
  const s = sizes[size];
  
  return (
    <span style={{
      display: 'inline-flex',
      alignItems: 'center',
      gap: s.gap,
      padding: s.padding,
      borderRadius: '9999px',
      backgroundColor: config.bg,
      border: `1px solid ${config.borderColor}`,
      fontFamily: 'Inter, system-ui, sans-serif',
      fontWeight: 600,
      fontSize: s.fontSize,
      lineHeight: '14px',
      letterSpacing: '0.55px',
      textTransform: 'uppercase',
      color: config.text,
    }}>
      <span 
        style={{ 
          width: s.indicatorSize, 
          height: s.indicatorSize, 
          borderRadius: '50%', 
          backgroundColor: config.dot 
        }} 
        aria-hidden="true" 
      />
      <span>{config.label}</span>
    </span>
  );
}

export interface FacetChipProps {
  facet: string;
  selected?: boolean;
  onClick?: () => void;
  count?: number;
}

const facetColors: Record<string, { bg: string; text: string; border: string; dotColor: string }> = {
  NATURE: { bg: '#eef5f0', text: '#1f4d2e', border: '#d2e4d7', dotColor: '#2e6f40' },
  WATER: { bg: '#ecf4fa', text: '#1d4f73', border: '#cce0f0', dotColor: '#266b96' },
  SACRED: { bg: '#fcf4e7', text: '#7d4a13', border: '#f0dec0', dotColor: '#a86419' },
  HERITAGE: { bg: '#f9eff4', text: '#6e3252', border: '#ead0de', dotColor: '#8a3e67' },
  INDUSTRIAL: { bg: '#f2efe9', text: '#45433c', border: '#dfdbd2', dotColor: '#5c5a52' },
  URBAN: { bg: '#eef1f8', text: '#2e3d59', border: '#d5dced', dotColor: '#425578' },
  DARK_HISTORY: { bg: '#f3f0ec', text: '#4a3d39', border: '#e0dad3', dotColor: '#614f49' },
  // New adventure facet
  ADVENTURE: { bg: '#fff4f0', text: '#e87947', border: '#e87947', dotColor: '#c45a28' },
};

export function FacetChip({ facet, selected, onClick, count }: FacetChipProps) {
  const colors = facetColors[facet] || facetColors.NATURE;
  
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '4px 10px',
        borderRadius: '6px',
        border: selected ? `1.5px solid ${colors.border}` : `1px solid ${colors.border}`,
        backgroundColor: selected ? colors.bg : '#f2efe9',
        color: selected ? colors.text : '#525650',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontWeight: 600,
        fontSize: '10.5px',
        lineHeight: '15px',
        letterSpacing: '0.04em',
        textTransform: 'uppercase',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 200ms cubic-bezier(0.22, 1, 0.36, 1)',
        whiteSpace: 'nowrap',
      }}
    >
      <span>{facet}</span>
      {count !== undefined && (
        <span style={{
          backgroundColor: selected ? 'rgba(255,255,255,0.5)' : 'rgba(255,255,255,0.7)',
          borderRadius: '9999px',
          padding: '2px 8px',
          fontSize: '10px',
          fontWeight: 600,
          lineHeight: '1',
        }}>
          {count}
        </span>
      )}
    </button>
  );
}

// Export the style types for external use
export const buttonVariantStyles = buttonBaseStyles;
export const chipVariantStyles = chipBaseStyles;