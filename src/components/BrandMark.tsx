import React from 'react';

export const OFFICIAL_LOGO_SRC = '/assets/aistudio/1797946888113_8ed036bf.jpg';

interface BrandMarkProps {
  onClick?: () => void;
  size?: 'sm' | 'md';
  variant?: 'header' | 'badge';
}

/**
 * Displays the permanent, unmodified official Global Mark logo image.
 * - `variant="header"`: compact SaaS lockup with the official logo (62x42px mobile,
 *   68x44px sm+) using object-fit: contain aligned cleanly left of "Global Mark".
 * - `variant="badge"`: standalone logo frame (used in footer without modification).
 */
export const BrandMark: React.FC<BrandMarkProps> = ({
  onClick,
  size = 'md',
  variant = 'badge',
}) => {
  const content =
    variant === 'header' ? (
      <span className="inline-flex items-center gap-2.5 sm:gap-3 shrink-0 whitespace-nowrap select-none">
        <span className="relative inline-flex items-center justify-center w-[62px] h-[42px] sm:w-[68px] sm:h-[44px] rounded-lg bg-white shrink-0 overflow-hidden ring-1 ring-white/15 shadow-[0_2px_10px_rgba(124,58,237,0.22)] motion-reduce:transition-none md:transition-[transform,box-shadow] md:duration-200 md:ease-out md:group-hover:scale-[1.03] md:group-hover:shadow-[0_4px_18px_-2px_rgba(139,92,246,0.45)]">
          <img
            src={OFFICIAL_LOGO_SRC}
            alt="Global Mark — Agence de publicité digitale à Kinshasa"
            width={975}
            height={1024}
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain [transform:scale(1.52)_translate(-0.7%,13.4%)] pointer-events-none"
          />
        </span>
        <span className="font-display text-[17px] sm:text-[18px] font-bold tracking-[-0.02em] leading-none text-[#F4F4F5] whitespace-nowrap md:transition-colors md:duration-200 md:group-hover:text-white">
          Global Mark
        </span>
      </span>
    ) : (
      <span
        className={`${
          size === 'sm'
            ? 'w-[92px] sm:w-[100px] px-1.5 py-0.5 rounded-md'
            : 'w-[100px] sm:w-[116px] px-1.5 py-1 rounded-lg'
        } inline-flex items-center justify-center bg-white shrink-0 ring-1 ring-violet-400/35 shadow-[0_0_16px_-4px_rgba(124,58,237,0.45)] transition-[transform,box-shadow] duration-200 ease-out group-hover:scale-[1.03] group-hover:shadow-[0_0_22px_-2px_rgba(139,92,246,0.68)]`}
      >
        <span className="relative block w-full aspect-[975/430] overflow-hidden">
          <img
            src={OFFICIAL_LOGO_SRC}
            alt="Global Mark — Service rapide et fiable"
            width={975}
            height={1024}
            decoding="async"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-[50%_26.7%]"
          />
        </span>
      </span>
    );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Global Mark — accueil"
        className="group inline-flex items-center shrink-0 rounded-lg transition-opacity hover:opacity-95 cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return <div className="group inline-flex items-center shrink-0">{content}</div>;
};
