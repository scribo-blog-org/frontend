'use client';

import './CountBadge.scss';

/**
 * Unread counter; renders nothing for 0, caps at 99+. `overlay` is the solid
 * look for a counter that sits on top of an icon.
 */
const CountBadge = ({
    value,
    overlay = false,
    className = '',
}: {
    value: number;
    overlay?: boolean;
    className?: string;
}) =>
    value > 0 ? (
        <i
            className={`count_badge${overlay ? ' count_badge_overlay' : ''} ${className}`.trim()}
        >
            {value > 99 ? '99+' : value}
        </i>
    ) : null;

export default CountBadge;
