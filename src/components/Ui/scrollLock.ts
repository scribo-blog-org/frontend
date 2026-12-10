'use client';

/**
 * Ref-counted page scroll lock shared by every blocking overlay (modal,
 * drawer, command palette), so closing one overlay never unlocks the page
 * while another one is still open.
 */
let locks = 0;

export function lockPageScroll() {
    if (typeof document === 'undefined') {
        return;
    }

    if (locks === 0) {
        const scroller =
            document.querySelector<HTMLElement>('.app-shell_content');
        const hadScrollbar = Boolean(
            scroller && scroller.offsetWidth - scroller.clientWidth > 0,
        );

        document.body.classList.toggle('no-scroll-bar', hadScrollbar);
        document.body.classList.add('no-scroll');
    }

    locks += 1;
}

export function unlockPageScroll() {
    if (typeof document === 'undefined' || locks === 0) {
        return;
    }

    locks -= 1;

    if (locks === 0) {
        document.body.classList.remove('no-scroll', 'no-scroll-bar');
    }
}
