import { brand } from '@/config/brand';
export default function BrandLogo({small=false}:{small?:boolean}) {
  return <div className="brand" aria-label={brand.nameFa}>
    <svg width={small?35:48} height={small?35:48} viewBox="0 0 48 48" fill="none" aria-hidden="true" style={{flex:'none'}}>
      <defs>
        <linearGradient id="epsg" x1="8" y1="6" x2="40" y2="44" gradientUnits="userSpaceOnUse">
          <stop style={{stopColor:'var(--blue)'}} />
          <stop offset="1" style={{stopColor:'var(--lav)'}} />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="14" style={{fill:'var(--blue-soft)',stroke:'color-mix(in srgb,var(--blue) 26%,transparent)',strokeWidth:1.4}} />
      <path d="M34 12C18 8.5 11.5 16 17 22.5c2 2 6.5 2.8 14 2.8M16 26c-5.5 6.5 2 15.5 15 12.8 2.8-.6 4.8-1.8 6.6-3.6" stroke="url(#epsg)" strokeWidth="6" strokeLinecap="round" fill="none"/>
      <path d="M15 26h18" style={{stroke:'var(--lav)'}} strokeWidth="4.2" strokeLinecap="round"/>
    </svg>
    <span>{brand.nameFa}</span>
  </div>;
}
