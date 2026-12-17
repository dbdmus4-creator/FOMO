import React from 'react';

/**
 * Playful, warm 3D-inspired geometric lifestyle illustration inspired by the user's reference image
 * (interlocking sculptural rings and warm spheres in Burnt Orange, Warm Ivory, Soft Black, and Muted Gold)
 */
export const SculpturalRingsArtwork: React.FC<{ className?: string }> = ({ className = 'w-36 h-36' }) => (
  <svg
    viewBox="0 0 220 200"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="orangeCylinder" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#BD6542" />
        <stop offset="55%" stopColor="#964B2E" />
        <stop offset="100%" stopColor="#632E1A" />
      </radialGradient>
      <radialGradient id="darkCylinder" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#46423E" />
        <stop offset="60%" stopColor="#22201E" />
        <stop offset="100%" stopColor="#121110" />
      </radialGradient>
      <radialGradient id="ivoryBlock" cx="30%" cy="25%" r="75%">
        <stop offset="0%" stopColor="#B8AD9E" />
        <stop offset="65%" stopColor="#877A6A" />
        <stop offset="100%" stopColor="#5C5246" />
      </radialGradient>
      <radialGradient id="goldRing" cx="35%" cy="35%" r="70%">
        <stop offset="0%" stopColor="#C49342" />
        <stop offset="70%" stopColor="#9A7025" />
        <stop offset="100%" stopColor="#6B4C14" />
      </radialGradient>
      <filter id="softDrop" x="-15%" y="-15%" width="130%" height="140%">
        <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#0B0A09" floodOpacity="0.45" />
      </filter>
    </defs>

    {/* Subtle ground shadow */}
    <ellipse cx="115" cy="182" rx="68" ry="10" fill="#0B0A09" fillOpacity="0.35" />

    <g filter="url(#softDrop)">
      {/* Bottom Gold Ring */}
      <circle cx="82" cy="134" r="24" stroke="url(#goldRing)" strokeWidth="14" />

      {/* Dark Charcoal Cylinder */}
      <rect
        x="48"
        y="56"
        width="56"
        height="48"
        rx="20"
        transform="rotate(-14 48 56)"
        fill="url(#darkCylinder)"
      />
      <ellipse
        cx="64"
        cy="78"
        rx="10"
        ry="15"
        transform="rotate(-14 64 78)"
        fill="#141312"
      />

      {/* Top Burnt Orange Torus / Cylinder */}
      <rect
        x="95"
        y="22"
        width="64"
        height="52"
        rx="24"
        transform="rotate(18 95 22)"
        fill="url(#orangeCylinder)"
      />
      <circle cx="132" cy="54" r="11" fill="#542513" />

      {/* Middle Warm Ivory Sculptural Cushion Block */}
      <rect
        x="98"
        y="76"
        width="62"
        height="50"
        rx="18"
        transform="rotate(8 98 76)"
        fill="url(#ivoryBlock)"
      />

      {/* Bottom Taupe / Charcoal Rounded Block */}
      <rect
        x="88"
        y="122"
        width="58"
        height="46"
        rx="18"
        transform="rotate(12 88 122)"
        fill="url(#darkCylinder)"
      />
    </g>
  </svg>
);

export const BalanceSpheresArtwork: React.FC<{ className?: string }> = ({ className = 'w-24 h-24' }) => (
  <svg
    viewBox="0 0 140 140"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={className}
    aria-hidden="true"
  >
    <defs>
      <radialGradient id="dishGrad" cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#B0A494" />
        <stop offset="65%" stopColor="#827564" />
        <stop offset="100%" stopColor="#594F43" />
      </radialGradient>
      <radialGradient id="sageSphere" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#528A6B" />
        <stop offset="65%" stopColor="#2B6145" />
        <stop offset="100%" stopColor="#193B29" />
      </radialGradient>
      <radialGradient id="terracottaSphere" cx="30%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#BA6242" />
        <stop offset="65%" stopColor="#944A2D" />
        <stop offset="100%" stopColor="#632E19" />
      </radialGradient>
    </defs>
    <ellipse cx="74" cy="124" rx="46" ry="7" fill="#0B0A09" fillOpacity="0.3" />
    {/* Pedestal cone */}
    <path d="M68 80 L98 118 H56 L68 80Z" fill="url(#dishGrad)" />
    {/* Sculptural Dish */}
    <ellipse cx="82" cy="56" rx="34" ry="30" transform="rotate(-18 82 56)" fill="url(#dishGrad)" />
    <ellipse cx="79" cy="54" rx="24" ry="20" transform="rotate(-18 79 54)" fill="#706455" />
    {/* Ribbed Sage Green Sphere */}
    <circle cx="46" cy="100" r="19" fill="url(#sageSphere)" />
    <path d="M30 95 Q46 86 62 95" stroke="#183826" strokeWidth="2.5" fill="none" />
    <path d="M29 103 Q46 94 63 103" stroke="#183826" strokeWidth="2.5" fill="none" />
    {/* Small Burnt Orange Sphere */}
    <circle cx="72" cy="112" r="11" fill="url(#terracottaSphere)" />
  </svg>
);

export const AvatarBadge: React.FC<{
  variant?: string;
  name: string;
  size?: 'sm' | 'md' | 'lg';
}> = ({ variant = 'avatar-orange', name, size = 'md' }) => {
  const initials = (name || 'F M')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const bgMap: Record<string, string> = {
    'avatar-orange': 'bg-[#A35233] text-[#F0E9DF]',
    'avatar-black': 'bg-[#12110F] text-[#DED6CA]',
    'avatar-green': 'bg-[#2B6145] text-[#EEF2EE]',
    'avatar-gold': 'bg-[#B57630] text-[#F0E9DF]',
  };

  const sizeMap = {
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-xl',
  };

  return (
    <div
      className={`${sizeMap[size]} ${
        bgMap[variant] || bgMap['avatar-orange']
      } rounded-full flex items-center justify-center font-display font-bold tracking-tight shadow-sm border-2 border-[#DED6CA]/25 shrink-0 select-none`}
      aria-label={name}
    >
      {initials || 'FM'}
    </div>
  );
};
