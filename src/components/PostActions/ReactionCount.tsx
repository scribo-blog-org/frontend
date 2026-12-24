'use client';

import { useState } from 'react';

/**
 * The number next to a reaction. The first one opens its place smoothly and
 * the last one closes it, so the buttons after it glide instead of jumping.
 */
const ReactionCount = ({
    value,
    pop = false,
}: {
    value: number;
    /** The new number slides in. */
    pop?: boolean;
}) => {
    // Stays on screen while its place closes.
    const [last, setLast] = useState(value);

    if (value > 0 && value !== last) {
        setLast(value);
    }

    return (
        <span
            className={`post_actions_count${value > 0 ? ' post_actions_count_shown' : ''}`}
            aria-hidden={value > 0 ? undefined : true}
        >
            <span className="post_actions_count_clip">
                {last > 0 ? (
                    <span
                        key={last}
                        className={`post_actions_count_value${pop ? ' post_actions_count_pop' : ''}`}
                    >
                        {last}
                    </span>
                ) : null}
            </span>
        </span>
    );
};

export default ReactionCount;
