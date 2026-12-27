import { useId } from 'react'
import './Logo.css'

export default function Logo({ compact = false }) {
  // Unique gradient ids, since the logo can appear more than once per page
  const id = useId().replace(/:/g, '')
  return (
    <div className={`fl-logo${compact ? ' fl-logo--compact' : ''}`}>
      <svg
        className="fl-logo__mark"
        viewBox="0 0 64 64"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={`${id}-bg`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#145239" />
            <stop offset="1" stopColor="#06241c" />
          </linearGradient>
          <linearGradient id={`${id}-loop`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#8fdc5c" />
            <stop offset="1" stopColor="#d4f5b8" />
          </linearGradient>
        </defs>
        <rect width="64" height="64" rx="15" fill={`url(#${id}-bg)`} />
        <g transform="translate(-1 -2.5)">
          <path
            d="M43 26.5c1-7.5 6.5-12 14-12.5c-.5 7.5-6 12.5-14 12.5Z"
            fill="#a8e86e"
          />
          <path
            d="M44.6 25.2l7.6-7.6"
            stroke="#145239"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          <path
            d="M30 38c-4.8-6-8.4-8.8-12-8.8a8.8 8.8 0 0 0 0 17.6c3.6 0 7.2-2.8 12-8.8s8.4-8.8 12-8.8a8.8 8.8 0 0 1 0 17.6c-3.6 0-7.2-2.8-12-8.8Z"
            fill="none"
            stroke={`url(#${id}-loop)`}
            strokeWidth="6"
            strokeLinejoin="round"
          />
        </g>
      </svg>
      <div className="fl-logo__text">
        <span className="fl-logo__name">FoodLoop</span>
        {!compact && (
          <span className="fl-logo__tagline">Zero Waste. Infinite Impact.</span>
        )}
      </div>
    </div>
  )
}
