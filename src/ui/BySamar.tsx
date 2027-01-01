/**
 * Animated creator byline: "✦ by SAMAR SAHNI ✦".
 * Used next to the logo on the menu and as a small watermark on the play screen.
 * The name has a moving gradient shine, the stars twinkle and the badge gently bobs.
 */
export function BySamar({ className = '' }: { className?: string }) {
  return (
    <span className={`by-samar ${className}`.trim()} role="img" aria-label="Made by Samar Sahni">
      <span className="by-samar-star" aria-hidden="true">
        ✦
      </span>
      <span className="by-samar-text" aria-hidden="true">
        <span className="by-samar-by">by</span> <span className="by-samar-name">SAMAR SAHNI</span>
      </span>
      <span className="by-samar-star" aria-hidden="true">
        ✦
      </span>
    </span>
  )
}
