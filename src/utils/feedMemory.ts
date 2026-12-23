/**
 * Remembers a feed when the user leaves it, so that the browser's back button
 * finds the same posts at the same place. Lives in memory: a full page load
 * starts from the top.
 */
export type FeedSnapshot = {
    viewer: string;
    tab: 'all' | 'following';
    items: any[];
    page: number;
    pages: number;
    total: number;
    top: number;
    /** The first visible post and its distance from the top of the screen. */
    anchor: { id: string; offset: number } | null;
};

// How long the position is kept while the posts settle (images, embeds).
const HOLD_MS = 1000;

const snapshots = new Map<string, FeedSnapshot>();
let returnedTo: string | null = null;

const markReturn = () => {
    const { pathname, search } = window.location;
    returnedTo = `${pathname}?${search.replace(/^\?/, '')}`;
};

if (typeof window !== 'undefined') {
    // The router may render the page right in its own popstate listener, before
    // ours. The Navigation API tells earlier; popstate is for browsers
    // without it.
    const { navigation } = window as unknown as { navigation?: EventTarget };

    if (navigation) {
        navigation.addEventListener('currententrychange', (event) => {
            if (
                (event as Event & { navigationType?: string })
                    .navigationType === 'traverse'
            ) {
                markReturn();
            }
        });
    } else {
        window.addEventListener('popstate', markReturn);
    }
}

/** The page opened by back / forward has a feed to put back. */
export const isReturningToFeed = (key: string) =>
    returnedTo === key && snapshots.has(key);

/** The same, and the feed was left scrolled down. */
export const isReturningScrolled = (key: string) =>
    isReturningToFeed(key) && (snapshots.get(key)?.top ?? 0) > 0;

/** Any page opened after a return is a new visit. */
export const settleNavigation = (key: string) => {
    if (returnedTo !== key) {
        returnedTo = null;
    }
};

export const recallFeed = (key: string, viewer: string) => {
    const snapshot = isReturningToFeed(key) ? snapshots.get(key) : undefined;
    return snapshot?.viewer === viewer ? snapshot : null;
};

export const rememberFeed = (key: string, snapshot: FeedSnapshot) => {
    if (snapshot.items.length) {
        snapshots.set(key, snapshot);
    } else {
        snapshots.delete(key);
    }
};

// From the layout, not from getBoundingClientRect: pages slide in when opened,
// and the slide would count as an offset.
const layoutTop = (node: HTMLElement) => {
    let top = 0;

    for (
        let current: HTMLElement | null = node;
        current;
        current = current.offsetParent as HTMLElement | null
    ) {
        top += current.offsetTop;
    }

    return top;
};

const offsetIn = (scroller: HTMLElement, post: HTMLElement) =>
    layoutTop(post) - layoutTop(scroller) - scroller.scrollTop;

const findPost = (column: HTMLElement, id: string) =>
    column.querySelector<HTMLElement>(`[data-post-id="${CSS.escape(id)}"]`);

export const readFeedPosition = (
    column: HTMLElement,
    scroller: HTMLElement,
): Pick<FeedSnapshot, 'top' | 'anchor'> => {
    const post = Array.from(
        column.querySelectorAll<HTMLElement>('[data-post-id]'),
    ).find((node) => offsetIn(scroller, node) + node.offsetHeight > 0);

    return {
        top: scroller.scrollTop,
        anchor: post
            ? {
                  id: post.dataset.postId || '',
                  offset: offsetIn(scroller, post),
              }
            : null,
    };
};

/** Puts the feed back and holds it there until it settles or the user acts. */
export const restoreFeedPosition = (
    column: HTMLElement,
    scroller: HTMLElement,
    { top, anchor }: Pick<FeedSnapshot, 'top' | 'anchor'>,
) => {
    const apply = () => {
        const post = top > 0 && anchor ? findPost(column, anchor.id) : null;

        if (!post || !anchor) {
            scroller.scrollTo({ top, behavior: 'instant' });
            return;
        }

        scroller.scrollBy({
            top: offsetIn(scroller, post) - anchor.offset,
            behavior: 'instant',
        });
    };

    // The browser's own scroll anchoring would correct the same shift twice.
    scroller.style.overflowAnchor = 'none';
    apply();

    const observer = new ResizeObserver(apply);
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const release = () => {
        window.clearTimeout(timer);
        observer.disconnect();
        scroller.style.overflowAnchor = '';
        events.forEach((name) =>
            window.removeEventListener(name, release, true),
        );
    };
    const timer = window.setTimeout(release, HOLD_MS);

    observer.observe(column);
    events.forEach((name) =>
        window.addEventListener(name, release, {
            capture: true,
            passive: true,
        }),
    );

    return release;
};
