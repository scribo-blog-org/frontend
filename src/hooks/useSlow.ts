import { useEffect, useState } from 'react';

/**
 * True once `loading` has lasted longer than `delay`, so a quick answer
 * replaces the old data without a flash of skeletons.
 */
export const useSlow = (loading: boolean, delay = 250) => {
    const [slow, setSlow] = useState(false);

    useEffect(() => {
        if (!loading) {
            return;
        }

        const timer = setTimeout(() => setSlow(true), delay);

        return () => {
            clearTimeout(timer);
            setSlow(false);
        };
    }, [loading, delay]);

    return loading && slow;
};
