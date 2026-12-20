import '../mascot.css';

/**
 * Original yellow alien that peeks over the top of the globe and pushes it round.
 * Two layers share the same animation: the head sits BEHIND the globe (so the globe hides its body),
 * the hands sit IN FRONT of the globe edge. Purely decorative.
 */
export function GlobeMascot() {
  return (
    <>
      <div className="mascot back" aria-hidden="true">
        <div className="mascot-rock"><div className="mascot-bob">
          <svg viewBox="0 0 240 240" width="100%" height="100%" overflow="visible">
            <defs>
              <radialGradient id="mBody" cx="38%" cy="28%" r="80%">
                <stop offset="0" stopColor="#fff6c9" /><stop offset="0.35" stopColor="#ffe17c" /><stop offset="1" stopColor="#eeb62f" />
              </radialGradient>
              <radialGradient id="mLimb" cx="35%" cy="30%" r="80%">
                <stop offset="0" stopColor="#fff0a8" /><stop offset="1" stopColor="#e8a926" />
              </radialGradient>
              <radialGradient id="mBulb" cx="35%" cy="30%" r="75%">
                <stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#ff9f7a" />
              </radialGradient>
            </defs>
            <g className="m-ant a1"><path d="M100 62 Q88 38 84 20" fill="none" stroke="#eeb62f" strokeWidth="6" strokeLinecap="round" /><circle cx="84" cy="18" r="10" fill="url(#mBulb)" stroke="#eeb62f" strokeWidth="3" /></g>
            <g className="m-ant a2"><path d="M140 62 Q152 38 156 20" fill="none" stroke="#eeb62f" strokeWidth="6" strokeLinecap="round" /><circle cx="156" cy="18" r="10" fill="url(#mBulb)" stroke="#eeb62f" strokeWidth="3" /></g>
            <path d="M120 54 C170 54 196 92 196 130 C196 170 164 210 120 210 C76 210 44 170 44 130 C44 92 70 54 120 54 Z" fill="url(#mBody)" stroke="#a8720c" strokeWidth="3" />
            <ellipse cx="46" cy="124" rx="9" ry="14" fill="url(#mLimb)" stroke="#a8720c" strokeWidth="2" />
            <ellipse cx="194" cy="124" rx="9" ry="14" fill="url(#mLimb)" stroke="#a8720c" strokeWidth="2" />
            <g className="m-eye e1"><ellipse cx="96" cy="108" rx="21" ry="25" fill="#fff" stroke="#171e19" strokeWidth="3" /><g className="m-pupil"><circle cx="99" cy="112" r="11" fill="#171e19" /><circle cx="103" cy="106" r="4" fill="#fff" /></g></g>
            <g className="m-eye e2"><ellipse cx="144" cy="108" rx="21" ry="25" fill="#fff" stroke="#171e19" strokeWidth="3" /><g className="m-pupil"><circle cx="147" cy="112" r="11" fill="#171e19" /><circle cx="151" cy="106" r="4" fill="#fff" /></g></g>
            <circle cx="72" cy="142" r="8" fill="#ff9f7a" opacity=".65" />
            <circle cx="168" cy="142" r="8" fill="#ff9f7a" opacity=".65" />
            <path className="m-mouth" d="M102 142 Q120 164 138 142 Q120 148 102 142 Z" fill="#171e19" stroke="#171e19" strokeWidth="4" strokeLinejoin="round" />
          </svg>
        </div></div>
      </div>

      <div className="mascot front" aria-hidden="true">
        <div className="mascot-rock"><div className="mascot-bob">
          <svg viewBox="0 0 240 240" width="100%" height="100%" overflow="visible">
            <g className="m-hand l">
              <ellipse cx="64" cy="184" rx="21" ry="17" fill="url(#mLimb)" stroke="#a8720c" strokeWidth="3" />
              <path d="M52 172 Q48 162 56 160 M64 169 Q62 158 70 157 M76 172 Q76 162 84 163" fill="none" stroke="#a8720c" strokeWidth="3" strokeLinecap="round" />
              <ellipse cx="58" cy="179" rx="6" ry="4" fill="#fff6c9" opacity=".8" />
            </g>
            <g className="m-hand r">
              <ellipse cx="176" cy="184" rx="21" ry="17" fill="url(#mLimb)" stroke="#a8720c" strokeWidth="3" />
              <path d="M188 172 Q192 162 184 160 M176 169 Q178 158 170 157 M164 172 Q164 162 156 163" fill="none" stroke="#a8720c" strokeWidth="3" strokeLinecap="round" />
              <ellipse cx="170" cy="179" rx="6" ry="4" fill="#fff6c9" opacity=".8" />
            </g>
          </svg>
        </div></div>
      </div>
    </>
  );
}
