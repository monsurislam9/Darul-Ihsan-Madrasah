import React, { useState, useEffect } from 'react';
import { EMBEDDED_LOGO_DATA_URI, resolveOfflineLogoSrc } from '../utils/offlineBrandingAssets';

interface InstitutionLogoProps {
  src?: string | null;
  alt?: string;
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
}

export const InstitutionLogo: React.FC<InstitutionLogoProps> = ({
  src,
  alt = 'দারুল ইহসান মাদরাসা লোগো',
  className = '',
  size = 'md',
}) => {
  const [hasError, setHasError] = useState(false);
  const [usedDefault, setUsedDefault] = useState(false);

  useEffect(() => {
    setHasError(false);
    setUsedDefault(false);
  }, [src]);

  // Size preset styles
  const sizeMap = {
    xs: 'w-7 h-7',
    sm: 'w-9 h-9',
    md: 'w-11 h-11',
    lg: 'w-14 h-14',
    xl: 'w-20 h-20',
  };

  const selectedSize = sizeMap[size] || sizeMap.md;

  const rawSrc = resolveOfflineLogoSrc(src);
  const effectiveSrc = usedDefault ? EMBEDDED_LOGO_DATA_URI : rawSrc;

  const handleError = () => {
    if (!usedDefault && rawSrc !== EMBEDDED_LOGO_DATA_URI) {
      setUsedDefault(true);
    } else {
      setHasError(true);
    }
  };

  // Fallback high-fidelity SVG vector emblem
  const renderFallbackSvg = () => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      className="w-full h-full object-contain"
    >
      <defs>
        <linearGradient id="logo-bg-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#064e3b" />
          <stop offset="50%" stopColor="#047857" />
          <stop offset="100%" stopColor="#065f46" />
        </linearGradient>
        <linearGradient id="logo-gold-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fde047" />
          <stop offset="50%" stopColor="#eab308" />
          <stop offset="100%" stopColor="#ca8a04" />
        </linearGradient>
      </defs>
      {/* Background circle */}
      <circle cx="256" cy="256" r="240" fill="url(#logo-bg-grad)" />
      {/* Decorative gold ring */}
      <circle
        cx="256"
        cy="256"
        r="226"
        fill="none"
        stroke="url(#logo-gold-grad)"
        strokeWidth="6"
        strokeDasharray="12 6"
        opacity="0.9"
      />
      <circle
        cx="256"
        cy="256"
        r="214"
        fill="none"
        stroke="#ffffff"
        strokeWidth="2"
        opacity="0.4"
      />

      {/* Minaret / Arch Top Icon */}
      <path
        d="M 256 90 C 240 120 226 150 226 170 L 286 170 C 286 150 272 120 256 90 Z"
        fill="url(#logo-gold-grad)"
      />
      <circle cx="256" cy="78" r="8" fill="url(#logo-gold-grad)" />
      <path d="M 256 60 L 256 70" stroke="url(#logo-gold-grad)" strokeWidth="4" strokeLinecap="round" />

      {/* Open Book (Quran / Kitab) */}
      <path
        d="M 256 220 Q 200 200 130 215 C 130 290 130 330 130 345 Q 200 325 256 350 Q 312 325 382 345 C 382 330 382 290 382 215 Q 312 200 256 220 Z"
        fill="#ffffff"
      />
      {/* Book Spine Center */}
      <path d="M 256 220 L 256 350" stroke="#047857" strokeWidth="6" strokeLinecap="round" />

      {/* Book Page Lines Left */}
      <path d="M 155 245 Q 200 235 240 248" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
      <path d="M 155 270 Q 200 260 240 273" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
      <path d="M 155 295 Q 200 285 240 298" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
      <path d="M 155 320 Q 200 310 240 323" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />

      {/* Book Page Lines Right */}
      <path d="M 272 248 Q 312 235 357 245" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
      <path d="M 272 273 Q 312 260 357 270" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
      <path d="M 272 298 Q 312 285 357 295" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />
      <path d="M 272 323 Q 312 310 357 320" stroke="#cbd5e1" strokeWidth="3" strokeLinecap="round" />

      {/* Wooden Rehal / Stand Base */}
      <path d="M 170 345 L 120 405 L 160 415 L 240 355 Z" fill="url(#logo-gold-grad)" />
      <path d="M 342 345 L 392 405 L 352 415 L 272 355 Z" fill="url(#logo-gold-grad)" />

      {/* Radiant Star */}
      <circle cx="256" cy="195" r="4" fill="url(#logo-gold-grad)" />
      <polygon
        points="256,182 259,190 267,190 260,195 263,203 256,198 249,203 252,195 245,190 253,190"
        fill="url(#logo-gold-grad)"
        transform="scale(1.4) translate(-73, -40)"
      />
    </svg>
  );

  return (
    <div
      className={`relative rounded-xl bg-white flex items-center justify-center overflow-hidden shrink-0 ${selectedSize} ${className}`}
    >
      {!hasError ? (
        <img
          src={effectiveSrc}
          alt={alt}
          crossOrigin="anonymous"
          className="w-full h-full object-contain"
          onError={handleError}
        />
      ) : (
        renderFallbackSvg()
      )}
    </div>
  );
};
