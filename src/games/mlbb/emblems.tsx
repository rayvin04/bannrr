import type { SVGProps } from 'react';
import { cn } from '@/lib/cn';
import { MLBB_RANK_META, MLBB_ROLE_META, type MlbbRankId, type MlbbRoleId } from './types';

/**
 * 100% original open-source MIT geometric SVG icons for MLBB roles & ranks
 * (zero copyrighted game/wiki assets).
 */
export function MlbbRoleIcon({
  role,
  className,
  ...props
}: { role: MlbbRoleId } & SVGProps<SVGSVGElement>) {
  const color = MLBB_ROLE_META[role].color;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('size-4 shrink-0', className)}
      {...props}
    >
      {role === 'roam' ? (
        <>
          <path
            d="M12 3L4.5 6.2V11.8C4.5 16.4 7.7 20.1 12 21.5C16.3 20.1 19.5 16.4 19.5 11.8V6.2L12 3Z"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
            fill={color}
            fillOpacity="0.18"
          />
          <path d="M12 7.5V16.5M8.5 11.5H15.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </>
      ) : null}

      {role === 'jungler' ? (
        <>
          <path
            d="M5 19L19 5M14.5 5H19V9.5"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M5 5L10.5 10.5M13.5 13.5L19 19"
            stroke={color}
            strokeWidth="2.1"
            strokeLinecap="round"
          />
        </>
      ) : null}

      {role === 'gold' ? (
        <>
          <circle
            cx="12"
            cy="12"
            r="8.2"
            stroke={color}
            strokeWidth="2"
            fill={color}
            fillOpacity="0.16"
          />
          <path
            d="M12 7.5L15 12L12 16.5L9 12L12 7.5Z"
            fill={color}
          />
        </>
      ) : null}

      {role === 'mid' ? (
        <>
          <path
            d="M12 2.8L15 9L21.2 12L15 15L12 21.2L9 15L2.8 12L9 9L12 2.8Z"
            stroke={color}
            strokeWidth="1.9"
            strokeLinejoin="round"
            fill={color}
            fillOpacity="0.18"
          />
          <circle cx="12" cy="12" r="2.2" fill={color} />
        </>
      ) : null}

      {role === 'exp' ? (
        <>
          <path
            d="M12 3.2L16.2 7.4L14.5 15.5H9.5L7.8 7.4L12 3.2Z"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
            fill={color}
            fillOpacity="0.18"
          />
          <path d="M8 18.5H16M12 15.5V21" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </>
      ) : null}

      {role === 'fill' ? (
        <>
          <circle cx="12" cy="12" r="8" stroke={color} strokeWidth="1.9" strokeDasharray="3 2.5" />
          <path d="M12 7V17M7 12H17" stroke={color} strokeWidth="2" strokeLinecap="round" />
        </>
      ) : null}
    </svg>
  );
}

export function MlbbRankCrest({
  rank,
  className,
  ...props
}: { rank: MlbbRankId } & SVGProps<SVGSVGElement>) {
  const meta = MLBB_RANK_META[rank];
  const isHighTier =
    rank === 'mythic' || rank === 'honor' || rank === 'glory' || rank === 'immortal';

  return (
    <svg
      viewBox="0 0 28 28"
      fill="none"
      aria-hidden="true"
      className={cn('size-5 shrink-0', className)}
      {...props}
    >
      <polygon
        points="14,2 24,8 22,20 14,26 6,20 4,8"
        fill={meta.secondary}
        fillOpacity="0.55"
        stroke={meta.primary}
        strokeWidth="2"
        strokeLinejoin="round"
      />
      {isHighTier ? (
        <polygon
          points="14,6.2 19,14 14,21.5 9,14"
          fill={meta.primary}
        />
      ) : (
        <circle cx="14" cy="14" r="4.2" fill={meta.primary} />
      )}
    </svg>
  );
}
