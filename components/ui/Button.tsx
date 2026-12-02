'use client';

import { forwardRef, ButtonHTMLAttributes } from 'react';
import { figma } from './design-tokens';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'radio' | 'radio-active' | 'chip' | 'chip-selected' | 'chip-filter' | 'filter-active' | 'filter-btn';
  size?: 'sm' | 'md' | 'lg' | 'icon-sm' | 'icon-md' | 'icon-lg' | 'filter-btn' | 'modal-btn';
  loading?: boolean;
  selected?: boolean;
}

const buttonStyles: Record<string, React.CSSProperties> = {
  primary: {
    backgroundColor: '#003729',
    color: '#fcf9f5',
    border: 'none',
    borderRadius: '4px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    padding: '10px 24px',
    height: '44px',
    minWidth: '140px',
    cursor: 'pointer',
    transition: 'background-color 150ms ease',
    boxShadow: '0px 1px 1px rgba(0,0,0,0.05)',
  },
  secondary: {
    backgroundColor: '#f6f3ef',
    color: '#1c1c1a',
    border: '1px solid #e5e2de',
    borderRadius: '4px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    padding: '8px 12px',
    height: '40px',
    cursor: 'pointer',
    transition: 'background-color 150ms ease',
  },
  outline: {
    backgroundColor: 'transparent',
    color: '#1c1c1a',
    border: '1px solid #e5e2de',
    borderRadius: '4px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    padding: '8px 12px',
    height: '40px',
    cursor: 'pointer',
    transition: 'background-color 150ms ease',
  },
  ghost: {
    backgroundColor: 'transparent',
    color: '#5c5f5a',
    border: 'none',
    borderRadius: '4px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '11px',
    lineHeight: '14px',
    letterSpacing: '0.88px',
    textTransform: 'uppercase',
    textDecoration: 'underline',
    textDecorationThickness: '1px',
    textUnderlineOffset: '2px',
    padding: '4px 8px',
    height: '28px',
    cursor: 'pointer',
    transition: 'background-color 150ms ease',
  },
  danger: {
    backgroundColor: '#dc2626',
    color: '#ffffff',
    border: 'none',
    borderRadius: '4px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    padding: '10px 24px',
    height: '44px',
    cursor: 'pointer',
    transition: 'background-color 150ms ease',
  },
  radio: {
    backgroundColor: '#f6f3ef',
    color: '#5c5f5a',
    border: 'none',
    borderRadius: '2px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    padding: '10px 60px',
    height: '40px',
    cursor: 'pointer',
    transition: 'background-color 150ms ease',
  },
  'radio-active': {
    backgroundColor: '#1e4e3f',
    color: '#fcf9f5',
    border: 'none',
    borderRadius: '2px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    padding: '10px 60px',
    height: '40px',
    cursor: 'pointer',
    boxShadow: '0px 1px 1px rgba(0,0,0,0.05)',
  },
  chip: {
    backgroundColor: '#f6f3ef',
    color: '#5c5f5a',
    border: '1px solid #e5e2de',
    borderRadius: '12px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.72px',
    textTransform: 'uppercase',
    padding: '4px 10px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
  'chip-selected': {
    backgroundColor: '#bbedd9',
    color: '#003729',
    border: '1px solid #bbedd9',
    borderRadius: '12px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.72px',
    textTransform: 'uppercase',
    padding: '4px 10px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
  'chip-filter': {
    backgroundColor: '#f0edea',
    color: '#404945',
    border: 'none',
    borderRadius: '2px',
    fontFamily: 'Space Mono, monospace',
    fontWeight: 400,
    fontSize: '10px',
    lineHeight: '15px',
    textTransform: 'uppercase',
    padding: '2px 8px',
    height: '20px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    cursor: 'default',
  },
  'filter-active': {
    backgroundColor: '#003729',
    color: '#fcf9f5',
    border: 'none',
    borderRadius: '8px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.72px',
    textTransform: 'uppercase',
    padding: '6px 14px',
    height: '40px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'pointer',
  },
  'filter-btn': {
    backgroundColor: '#ffffff',
    color: '#1c1c1a',
    border: '1px solid #e5e2de',
    borderRadius: '8px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    padding: '6px 14px',
    height: '40px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '10px',
    cursor: 'pointer',
    boxShadow: '0px 1px 1px rgba(0,0,0,0.05)',
    transition: 'all 150ms ease',
  },
  'modal-btn': {
    backgroundColor: '#1e4e3f',
    color: '#fcf9f5',
    border: 'none',
    borderRadius: '4px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    padding: '12px 24px',
    height: '48px',
    minWidth: '140px',
    cursor: 'pointer',
    boxShadow: '0px 1px 1px rgba(0,0,0,0.05)',
  },
  'icon-sm': {
    width: '28px',
    height: '28px',
    padding: 0,
    borderRadius: '2px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  'icon-md': {
    width: '32px',
    height: '32px',
    padding: 0,
    borderRadius: '2px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  'icon-lg': {
    width: '44px',
    height: '44px',
    padding: 0,
    borderRadius: '2px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ 
    children, 
    variant = 'primary', 
    size = 'md', 
    loading, 
    selected,
    className = '', 
    disabled, 
    style,
    onClick,
    ...props 
  }, ref) => {
    const baseStyle = buttonStyles[variant] || buttonStyles.primary;
    const isActive = variant === 'radio-active' || variant === 'chip-selected' || variant === 'filter-active';
    
    const combinedStyle: React.CSSProperties = {
      ...baseStyle,
      ...style,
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
  variant?: 'default' | 'success' | 'warning' | 'info' | 'filter' | 'filter-selected';
  icon?: React.ReactNode;
  count?: number;
}

const chipStyles: Record<string, React.CSSProperties> = {
  default: {
    backgroundColor: '#f6f3ef',
    color: '#5c5f5a',
    border: '1px solid #e5e2de',
    borderRadius: '12px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.72px',
    textTransform: 'uppercase',
    padding: '4px 10px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
  success: {
    backgroundColor: '#bbedd9',
    color: '#003729',
    border: '1px solid #bbedd9',
    borderRadius: '12px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.72px',
    textTransform: 'uppercase',
    padding: '4px 10px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
  warning: {
    backgroundColor: '#fef3c7',
    color: '#92400e',
    border: '1px solid #fde68a',
    borderRadius: '12px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.72px',
    textTransform: 'uppercase',
    padding: '4px 10px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
  info: {
    backgroundColor: '#dbeafe',
    color: '#1e40af',
    border: '1px solid #93c5fd',
    borderRadius: '12px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.72px',
    textTransform: 'uppercase',
    padding: '4px 10px',
    height: '32px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    transition: 'all 150ms ease',
  },
  filter: {
    backgroundColor: '#f0edea',
    color: '#404945',
    border: 'none',
    borderRadius: '2px',
    fontFamily: 'Space Mono, monospace',
    fontWeight: 400,
    fontSize: '10px',
    lineHeight: '15px',
    textTransform: 'uppercase',
    padding: '2px 8px',
    height: '20px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '4px',
    cursor: 'default',
  },
  'filter-selected': {
    backgroundColor: '#e4eee9',
    color: '#1c1c1a',
    border: '1px solid #bbedd9',
    borderRadius: '4px',
    fontFamily: 'Inter, system-ui, sans-serif',
    fontWeight: 600,
    fontSize: '12px',
    lineHeight: '16px',
    letterSpacing: '0.6px',
    textTransform: 'uppercase',
    padding: '10px 12px',
    height: '36px',
    display: 'inline-flex',
    alignItems: 'center',
    gap: '8px',
    cursor: 'pointer',
    transition: 'all 150ms ease',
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
  count 
}: ChipProps) {
  const styles = chipStyles[variant] || chipStyles.default;
  const isSelected = selected || variant === 'success' || variant === 'filter-selected';
  
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ 
        ...styles, 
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
    bg: '#bbedd9', 
    text: '#003729', 
    dot: '#16a34a', 
    label: 'OPEN',
    borderColor: '#bbedd9',
  },
  SEASONAL: { 
    bg: '#fef3c7', 
    text: '#92400e', 
    dot: '#eab308', 
    label: 'SEASONAL',
    borderColor: '#dee0da',
  },
  PERMIT: { 
    bg: '#ffedd5', 
    text: '#c2410c', 
    dot: '#f97316', 
    label: 'PERMIT',
    borderColor: '#ffedd5',
  },
  RESTRICTED: { 
    bg: '#fee2e2', 
    text: '#991b1b', 
    dot: '#dc2626', 
    label: 'RESTRICTED',
    borderColor: '#fee2e2',
  },
  CLOSED: { 
    bg: '#f3f4f6', 
    text: '#374151', 
    dot: '#6b7280', 
    label: 'CLOSED',
    borderColor: '#f3f4f6',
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
  NATURE: { bg: '#e4eee9', text: '#1c1c1a', border: '#bbedd9', dotColor: '#3c7a4a' },
  WATER: { bg: '#dbeafe', text: '#1e40af', border: '#93c5fd', dotColor: '#2b6e8f' },
  SACRED: { bg: '#fef3c7', text: '#92400e', border: '#fde68a', dotColor: '#be185d' },
  HERITAGE: { bg: '#fce7f3', text: '#be185d', border: '#fbcfe8', dotColor: '#b45309' },
  INDUSTRIAL: { bg: '#f3f4f6', text: '#374151', border: '#d1d5db', dotColor: '#374151' },
  URBAN: { bg: '#e0e7ff', text: '#312e81', border: '#c7d2fe', dotColor: '#312e81' },
  DARK_HISTORY: { bg: '#f5f5f4', text: '#44403c', border: '#e7e5e4', dotColor: '#44403c' },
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
        padding: '8px 12px',
        borderRadius: '4px',
        border: selected ? `2px solid ${colors.border}` : `1px solid ${colors.border}`,
        backgroundColor: selected ? colors.bg : '#f6f3ef',
        color: selected ? colors.text : '#5c5f5a',
        fontFamily: 'Inter, system-ui, sans-serif',
        fontWeight: 600,
        fontSize: '12px',
        lineHeight: '16px',
        letterSpacing: '0.6px',
        textTransform: 'uppercase',
        cursor: onClick ? 'pointer' : 'default',
        transition: 'all 150ms ease',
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