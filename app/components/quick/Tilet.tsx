// A woven border band, after the tilet on a habesha kemis. It marks the seams between parts of the page.
export default function Tilet() {
  return (
    <div className="tilet" aria-hidden="true">
      <svg width="100%" height="22" preserveAspectRatio="none">
        <defs>
          <pattern id="tilet-weave" width="44" height="22" patternUnits="userSpaceOnUse">
            <rect width="44" height="22" fill="#FFFFFF" />
            <rect y="0" width="44" height="3" fill="#2346E0" />
            <rect y="19" width="44" height="3" fill="#2346E0" />
            <path d="M0 11 L5.5 5 L11 11 L5.5 17 Z" fill="#FF5B49" />
            <path d="M11 11 L16.5 5 L22 11 L16.5 17 Z" fill="#FFCD1F" />
            <path d="M22 11 L27.5 5 L33 11 L27.5 17 Z" fill="#19A463" />
            <path d="M33 11 L38.5 5 L44 11 L38.5 17 Z" fill="#FFCD1F" />
            <rect x="4.5" y="10" width="2" height="2" fill="#FFFFFF" />
            <rect x="15.5" y="10" width="2" height="2" fill="#101935" />
            <rect x="26.5" y="10" width="2" height="2" fill="#FFFFFF" />
            <rect x="37.5" y="10" width="2" height="2" fill="#101935" />
          </pattern>
        </defs>
        <rect width="100%" height="22" fill="url(#tilet-weave)" />
      </svg>
    </div>
  );
}
