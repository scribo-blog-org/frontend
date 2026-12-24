import { MENTION_STORAGE_PATTERN } from './mentions';
import { MENTION_IN_TEXT, profilePathFromNick } from './plainRichText';
import { linkifyHashtagsInHtml } from '../utils/hashtags';
import { decorateCodeBlocksHtml } from './codeBlocks';

const SKIP_TAGS = new Set(['A', 'SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'PRE']);

function stripLegacyMentionMarkup(html: any) {
    if (!html) {
        return '';
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    doc.querySelectorAll('[data-user-id]').forEach((node: any) => {
        node.replaceWith(doc.createTextNode(node.textContent || ''));
    });

    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const textNodes: any[] = [];
    while (walker.nextNode()) {
        textNodes.push(walker.currentNode);
    }

    for (const node of textNodes) {
        const stripped = String(node.nodeValue || '').replace(
            MENTION_STORAGE_PATTERN,
            '',
        );
        if (stripped !== node.nodeValue) {
            node.nodeValue = stripped;
        }
    }

    return doc.body.innerHTML;
}

const URL_IN_TEXT = /(?:https?:\/\/|www\.)[^\s<>"'`]+[^\s<>"'`.,;:!?)\]}]/gi;

function linkifyPlainUrlsInHtml(html: any) {
    if (!html) {
        return '';
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const nodes: any[] = [];
    while (walker.nextNode()) {
        nodes.push(walker.currentNode);
    }

    for (const node of nodes) {
        const parent = node.parentElement;
        if (
            !parent ||
            SKIP_TAGS.has(parent.tagName) ||
            parent.closest('a, pre, code')
        ) {
            continue;
        }

        const text = node.nodeValue || '';
        URL_IN_TEXT.lastIndex = 0;
        if (!URL_IN_TEXT.test(text)) {
            continue;
        }

        URL_IN_TEXT.lastIndex = 0;
        const fragment = doc.createDocumentFragment();
        let lastIndex = 0;
        let match = URL_IN_TEXT.exec(text);

        while (match) {
            if (match.index > lastIndex) {
                fragment.appendChild(
                    doc.createTextNode(text.slice(lastIndex, match.index)),
                );
            }

            const link = doc.createElement('a');
            link.href = /^https?:\/\//i.test(match[0])
                ? match[0]
                : `https://${match[0]}`;
            link.target = '_blank';
            link.rel = 'noopener noreferrer';
            link.textContent = match[0];
            fragment.appendChild(link);

            lastIndex = match.index + match[0].length;
            match = URL_IN_TEXT.exec(text);
        }

        if (lastIndex < text.length) {
            fragment.appendChild(doc.createTextNode(text.slice(lastIndex)));
        }

        node.replaceWith(fragment);
    }

    return doc.body.innerHTML;
}
function linkifyPlainMentionsInHtml(html: any) {
    if (!html) {
        return '';
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    doc.querySelectorAll('span.mention').forEach((node: any) => {
        if (node.closest('pre, code')) {
            node.replaceWith(doc.createTextNode(node.textContent || ''));
            return;
        }
        const nick = (node.textContent || '').replace(/^@/, '');
        const link = doc.createElement('a');
        link.className = 'mention';
        link.href = profilePathFromNick(nick);
        link.textContent = node.textContent || `@${nick}`;
        node.replaceWith(link);
    });

    const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT);
    const nodes: any[] = [];
    while (walker.nextNode()) {
        nodes.push(walker.currentNode);
    }

    for (const node of nodes) {
        const parent = node.parentElement;
        if (
            !parent ||
            SKIP_TAGS.has(parent.tagName) ||
            parent.closest('a, pre, code')
        ) {
            continue;
        }

        const text = node.nodeValue || '';
        MENTION_IN_TEXT.lastIndex = 0;
        if (!MENTION_IN_TEXT.test(text)) {
            continue;
        }

        MENTION_IN_TEXT.lastIndex = 0;
        const fragment = doc.createDocumentFragment();
        let lastIndex = 0;
        let match = MENTION_IN_TEXT.exec(text);

        while (match) {
            if (match.index > lastIndex) {
                fragment.appendChild(
                    doc.createTextNode(text.slice(lastIndex, match.index)),
                );
            }

            const nick = match[0].slice(1);
            const link = doc.createElement('a');
            link.className = 'mention';
            link.href = profilePathFromNick(nick);
            link.textContent = match[0];
            fragment.appendChild(link);
            lastIndex = match.index + match[0].length;
            match = MENTION_IN_TEXT.exec(text);
        }

        if (lastIndex < text.length) {
            fragment.appendChild(doc.createTextNode(text.slice(lastIndex)));
        }

        parent.replaceChild(fragment, node);
    }

    return doc.body.innerHTML;
}

function openLinksInNewTab(html: any) {
    if (!html) {
        return '';
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    doc.querySelectorAll('a[href]').forEach((link: any) => {
        if (link.classList.contains('mention')) {
            return;
        }
        if (link.classList.contains('hashtag')) {
            return;
        }
        const href = link.getAttribute('href') || '';
        if (/^https?:\/\//i.test(href) || /^mailto:/i.test(href)) {
            link.setAttribute('target', '_blank');
            link.setAttribute('rel', 'noopener noreferrer');
        }
    });

    return doc.body.innerHTML;
}
export function enrichPostHtml(
    html: any,
    highlight?: Parameters<typeof decorateCodeBlocksHtml>[1],
) {
    if (!html) {
        return '';
    }

    const cleaned = stripLegacyMentionMarkup(html);
    return openLinksInNewTab(
        decorateCodeBlocksHtml(
            linkifyHashtagsInHtml(
                linkifyPlainMentionsInHtml(linkifyPlainUrlsInHtml(cleaned)),
            ),
            highlight,
        ),
    );
}

export function extractMentionUserIdsFromHtml(html: any) {
    if (!html) {
        return [];
    }

    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');
    const ids: any[] = [];

    doc.querySelectorAll('[data-user-id]').forEach((node: any) => {
        const id = node.getAttribute('data-user-id');
        if (id) {
            ids.push(id);
        }
    });

    return [...new Set(ids)];
}
