import React from 'react';

interface IconProps {
  name?: string;
  size?: number;
  color?: string;
}

export const VectorIcon: React.FC<IconProps> = ({
  name = 'trending-up',
  size = 32,
  color = 'currentColor',
}) => {
  const key = (name || 'trending-up').toLowerCase().trim();
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };

  if (key.includes('down') || key.includes('drop') || key.includes('loss') || key.includes('bear')) {
    return (
      <svg {...common}>
        <polyline points="22 17 13.5 8.5 8.5 13.5 2 7" />
        <polyline points="16 17 22 17 22 11" />
      </svg>
    );
  }
  if (key.includes('bank') || key.includes('rbi') || key.includes('landmark') || key.includes('policy') || key.includes('gov')) {
    return (
      <svg {...common}>
        <line x1="3" x2="21" y1="22" y2="22" />
        <line x1="6" x2="6" y1="18" y2="11" />
        <line x1="10" x2="10" y1="18" y2="11" />
        <line x1="14" x2="14" y1="18" y2="11" />
        <line x1="18" x2="18" y1="18" y2="11" />
        <polygon points="12 2 20 7 4 7" />
      </svg>
    );
  }
  if (key.includes('coin') || key.includes('rupee') || key.includes('money') || key.includes('fund') || key.includes('capital')) {
    return (
      <svg {...common}>
        <circle cx="9" cy="9" r="6" />
        <path d="M18.09 10.37A6 6 0 1 1 10.34 18" />
        <path d="M7 7h4" />
        <path d="M7 10h3" />
      </svg>
    );
  }
  if (key.includes('cpu') || key.includes('tech') || key.includes('ai') || key.includes('it') || key.includes('chip')) {
    return (
      <svg {...common}>
        <rect width="16" height="16" x="4" y="4" rx="2" />
        <rect width="6" height="6" x="9" y="9" rx="1" />
        <path d="M15 2v2" /><path d="M9 2v2" /><path d="M15 20v2" /><path d="M9 20v2" />
        <path d="M2 15h2" /><path d="M2 9h2" /><path d="M20 15h2" /><path d="M20 9h2" />
      </svg>
    );
  }
  if (key.includes('building') || key.includes('company') || key.includes('corp') || key.includes('office')) {
    return (
      <svg {...common}>
        <rect width="16" height="20" x="4" y="2" rx="2" ry="2" />
        <path d="M9 22v-4h6v4" />
        <path d="M8 6h.01" /><path d="M16 6h.01" />
        <path d="M12 6h.01" /><path d="M12 10h.01" />
        <path d="M12 14h.01" /><path d="M16 10h.01" />
        <path d="M16 14h.01" /><path d="M8 10h.01" />
        <path d="M8 14h.01" />
      </svg>
    );
  }
  if (key.includes('alert') || key.includes('warn') || key.includes('risk')) {
    return (
      <svg {...common}>
        <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
        <path d="M12 9v4" />
        <path d="M12 17h.01" />
      </svg>
    );
  }
  if (key.includes('shield') || key.includes('sebi') || key.includes('sec') || key.includes('safe')) {
    return (
      <svg {...common}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }
  if (key.includes('zap') || key.includes('power') || key.includes('energy') || key.includes('flash')) {
    return (
      <svg {...common}>
        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
      </svg>
    );
  }
  if (key.includes('globe') || key.includes('export') || key.includes('world') || key.includes('macro')) {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" />
        <line x1="2" x2="22" y1="12" y2="12" />
        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
      </svg>
    );
  }
  if (key.includes('bar') || key.includes('chart') || key.includes('data') || key.includes('stat')) {
    return (
      <svg {...common}>
        <line x1="12" x2="12" y1="20" y2="10" />
        <line x1="18" x2="18" y1="20" y2="4" />
        <line x1="6" x2="6" y1="20" y2="16" />
      </svg>
    );
  }
  if (key.includes('clock') || key.includes('time') || key.includes('quarter')) {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" />
        <polyline points="12 6 12 12 16 14" />
      </svg>
    );
  }
  if (key.includes('target') || key.includes('focus') || key.includes('goal')) {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    );
  }
  if (key.includes('factory') || key.includes('auto') || key.includes('mfg') || key.includes('ind')) {
    return (
      <svg {...common}>
        <path d="M2 20a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8l-7 5V8l-7 5V4a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z" />
        <path d="M17 18h1" /><path d="M12 18h1" /><path d="M7 18h1" />
      </svg>
    );
  }
  if (key.includes('layers') || key.includes('sector') || key.includes('stack')) {
    return (
      <svg {...common}>
        <polygon points="12 2 2 7 12 12 22 7 12 2" />
        <polyline points="2 17 12 22 22 17" />
        <polyline points="2 12 12 17 22 12" />
      </svg>
    );
  }
  if (key.includes('check') || key.includes('done') || key.includes('verify')) {
    return (
      <svg {...common}>
        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
        <polyline points="22 4 12 14.01 9 11.01" />
      </svg>
    );
  }
  if (key.includes('briefcase') || key.includes('deal') || key.includes('merger')) {
    return (
      <svg {...common}>
        <rect width="20" height="14" x="2" y="7" rx="2" ry="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    );
  }
  if (key.includes('bell') || key.includes('subscribe') || key.includes('news')) {
    return (
      <svg {...common}>
        <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
      </svg>
    );
  }

  // Default: trending-up
  return (
    <svg {...common}>
      <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
      <polyline points="16 7 22 7 22 13" />
    </svg>
  );
};
