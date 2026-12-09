import { useEffect, useState } from 'react';
import { BASE } from '../api';

const COLOR_MAP = {
  white: '#f1f5f9',
  silver: '#cbd5e1',
  grey: '#64748b',
  gray: '#64748b',
  black: '#1e293b',
  red: '#dc2626',
  blue: '#2563eb',
  green: '#15803d',
};

const BODY_PATHS = {
  SUV: 'M48 165 L62 122 Q72 104 98 104 L215 104 Q242 104 265 130 L328 136 Q350 140 352 162 L352 178 L48 178 Z',
  Hatchback: 'M52 166 L72 122 Q82 106 108 106 L205 106 Q235 106 266 132 L328 138 Q348 142 350 164 L350 178 L52 178 Z',
  Coupe: 'M46 168 L72 134 Q102 106 146 106 L208 106 Q242 106 276 134 L334 140 Q352 144 354 166 L354 178 L46 178 Z',
  Sedan: 'M46 166 L68 134 Q92 106 124 106 L214 106 Q244 106 270 134 L332 138 Q352 142 354 164 L354 178 L46 178 Z',
};

export function resolveImageUrl(url) {
  if (!url) return '';
  return url.startsWith('/uploads/') ? `${BASE}${url}` : url;
}

// Shows the vehicle photo (URL or uploaded file), or falls back to a studio SVG
export default function CarImage({ car }) {
  const [failed, setFailed] = useState(false);
  const src = resolveImageUrl(car.image_url);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`${car.brand} ${car.model}`}
        onError={() => setFailed(true)}
      />
    );
  }

  const paint = COLOR_MAP[(car.color || '').trim().toLowerCase()] || '#3b82f6';
  const bodyPath = BODY_PATHS[car.category] || BODY_PATHS.Sedan;

  return (
    <svg viewBox="0 0 400 250" role="img" aria-label={`${car.brand} ${car.model} illustration`}>
      <defs>
        <linearGradient id={`bg-${car.id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#0f172a" />
          <stop offset="100%" stopColor="#1e293b" />
        </linearGradient>
      </defs>
      <rect width="400" height="250" fill={`url(#bg-${car.id})`} />
      <ellipse cx="200" cy="194" rx="145" ry="18" fill="rgba(255,255,255,0.08)" />
      <text x="24" y="38" fill="rgba(255,255,255,0.22)" fontSize="22" fontWeight="800" fontFamily="system-ui, sans-serif">
        {car.brand}
      </text>
      <text x="24" y="58" fill="rgba(255,255,255,0.45)" fontSize="12" fontWeight="600" fontFamily="system-ui, sans-serif">
        {car.year} · {car.category}
      </text>
      <path d={bodyPath} fill={paint} stroke="rgba(255,255,255,0.35)" strokeWidth="2" />
      <path d="M114 114 L208 114 L244 134 L100 134 Z" fill="#0f172a" opacity="0.72" />
      <circle cx="114" cy="178" r="24" fill="#0f172a" stroke="#94a3b8" strokeWidth="4" />
      <circle cx="114" cy="178" r="10" fill="#cbd5e1" />
      <circle cx="288" cy="178" r="24" fill="#0f172a" stroke="#94a3b8" strokeWidth="4" />
      <circle cx="288" cy="178" r="10" fill="#cbd5e1" />
    </svg>
  );
}
