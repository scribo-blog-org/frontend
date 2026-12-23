import { useCallback } from 'react';
import { useNavigate } from '@/navigation';

// True when the history entry before this one belongs to the app. Browsers
// without the Navigation API get a guess: either the user reached this page by
// client-side navigation (the document was loaded at another URL), or the full
// page load came from a same-origin referrer.
const hasInAppHistory = () => {
    if (typeof window === 'undefined' || window.history.length <= 1) {
        return false;
    }

    const canGoBack = (window as { navigation?: { canGoBack?: boolean } })
        .navigation?.canGoBack;

    if (typeof canGoBack === 'boolean') {
        return canGoBack;
    }

    try {
        const entry = performance.getEntriesByType('navigation')[0] as
            PerformanceNavigationTiming | undefined;
        if (entry?.name) {
            const landed = new URL(entry.name);
            if (
                landed.pathname + landed.search !==
                window.location.pathname + window.location.search
            ) {
                return true;
            }
        }
    } catch {}

    try {
        return (
            !!document.referrer &&
            new URL(document.referrer).origin === window.location.origin
        );
    } catch {
        return false;
    }
};

/**
 * Goes to the page the user came from; to `fallback` when the page was opened
 * directly, by a link from an email for example.
 */
export const useGoBack = (fallback: string) => {
    const navigate = useNavigate();

    return useCallback(() => {
        if (hasInAppHistory()) {
            navigate(-1);
            return;
        }

        navigate(fallback);
    }, [navigate, fallback]);
};
