/**
 * Minimal warm Hygge line-art illustration (open journal, mug, & sparkles).
 */
export function HyggeCozyIllustration({ width = 110, height = 76 }) {
    return (
        <svg
            width={width}
            height={height}
            viewBox="0 0 120 80"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
        >
            {/* Open notebook */}
            <path
                d="M16 58V28C16 24 20 22 25 22H48C53 22 57 25 58 28V60C57 57 53 56 48 56H22C18 56 16 57 16 58Z"
                fill="#FDF6EB"
                stroke="#1F1A17"
                strokeWidth="1.6"
                strokeLinejoin="round"
            />
            <path
                d="M100 58V28C100 24 96 22 91 22H68C63 22 59 25 58 28V60C59 57 63 56 68 56H94C98 56 100 57 100 58Z"
                fill="#FFFFFF"
                stroke="#1F1A17"
                strokeWidth="1.6"
                strokeLinejoin="round"
            />
            <path d="M26 33H46M26 41H44M68 33H88M68 41H84" stroke="#C89B54" strokeWidth="1.6" strokeLinecap="round" />
            {/* Sparkles */}
            <path
                d="M58 10L59.8 14.2L64 16L59.8 17.8L58 22L56.2 17.8L52 16L56.2 14.2L58 10Z"
                fill="#C89B54"
            />
            <circle cx="96" cy="14" r="2.2" fill="#E2BE84" />
            <circle cx="22" cy="15" r="1.8" fill="#E2BE84" />
        </svg>
    );
}
