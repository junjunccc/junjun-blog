import { SITE_CONFIG } from "../../config/site.config";

// Split the ink plate into two identical impressions of JUN.
const JUN = "M8 1H51V47Q51 72 25 72Q0 72 0 49V42H18V49Q18 56 24.5 56Q31 56 31 48V17H8Z M57 1H77V47Q77 56 85 56Q93 56 93 47V1H113V46Q113 72 85 72Q57 72 57 46Z M120 71V1H141L161 38V1H179V71H159L138 33V71Z";

export function ArchiveTitle() {
  const [name, subtitle] = SITE_CONFIG.homeTitle.split(" // ", 2);
  return (
    <h1 className="archive-title" aria-label={SITE_CONFIG.homeTitle}>
      {name === "JUNJUN" ? (
        <svg aria-hidden="true" viewBox="0 0 364 73" fill="currentColor">
          <defs>
            <filter id="worn-ink" x="-5%" y="-10%" width="110%" height="120%">
              <feTurbulence type="fractalNoise" baseFrequency=".38" numOctaves="3" seed="5" result="dust" />
              <feDisplacementMap in="SourceGraphic" in2="dust" scale="3.2" xChannelSelector="R" yChannelSelector="G" result="ink" />
              <feColorMatrix in="dust" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 6 -1.02" />
              <feComposite in="ink" operator="in" />
            </filter>
          </defs>
          <g filter="url(#worn-ink)">
            <path d={JUN} />
            <path d={JUN} transform="translate(185 0)" />
          </g>
        </svg>
      ) : name}
      {subtitle && <span>{subtitle}</span>}
    </h1>
  );
}
