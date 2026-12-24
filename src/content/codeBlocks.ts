export const CODE_LANGUAGE_PATTERN = /^[a-z0-9+#-]{1,20}$/;

/** The editor's name for a block without a language; posts don't store it. */
export const PLAIN_LANGUAGE = 'plain';

export function normalizeCodeLanguage(value: unknown) {
    const language = String(value || '')
        .trim()
        .toLowerCase();

    return CODE_LANGUAGE_PATTERN.test(language) ? language : '';
}

export function languageFromClassName(className: unknown) {
    const match = String(className || '').match(/(?:^|\s)language-([^\s]+)/);
    return match ? normalizeCodeLanguage(match[1]) : '';
}

function collectText(node: Node): string {
    if (node.nodeType === Node.TEXT_NODE) {
        return node.nodeValue || '';
    }

    if (node.nodeType !== Node.ELEMENT_NODE) {
        return '';
    }

    if ((node as Element).tagName === 'BR') {
        return '\n';
    }

    let text = '';
    node.childNodes.forEach((child) => {
        text += collectText(child);
    });
    return text;
}

export function exportCodeBlocksHtml(html: string) {
    if (!html || !/<pre[\s>]/i.test(html)) {
        return html;
    }

    const doc = new DOMParser().parseFromString(html, 'text/html');

    doc.querySelectorAll('pre').forEach((pre) => {
        const language = normalizeCodeLanguage(
            pre.getAttribute('data-language') ||
                pre.getAttribute('data-highlight-language'),
        );
        const code = doc.createElement('code');
        if (language && language !== PLAIN_LANGUAGE) {
            code.className = `language-${language}`;
        }
        code.textContent = collectText(pre).replace(/\n$/, '');

        const next = doc.createElement('pre');
        next.appendChild(code);
        pre.replaceWith(next);
    });

    return doc.body.innerHTML;
}

export function importCodeBlocksHtml(html: string) {
    if (!html || !/<pre[\s>]/i.test(html)) {
        return html;
    }

    const doc = new DOMParser().parseFromString(html, 'text/html');

    doc.querySelectorAll('pre').forEach((pre) => {
        const code = pre.querySelector('code');
        const language = normalizeCodeLanguage(
            languageFromClassName(code?.className) ||
                pre.getAttribute('data-language'),
        );
        const text = collectText(code ?? pre);

        const next = doc.createElement('pre');
        if (language) {
            next.setAttribute('data-language', language);
        }
        text.split('\n').forEach((line, index) => {
            if (index > 0) {
                next.appendChild(doc.createElement('br'));
            }
            if (line) {
                next.appendChild(doc.createTextNode(line));
            }
        });
        pre.replaceWith(next);
    });

    return doc.body.innerHTML;
}

type CodeHighlighter = (
    code: string,
    language: string,
) => { text: string; className?: string }[];

export const hasCodeBlocks = (html: unknown) => /<pre[\s>]/i.test(String(html));

/** Adds the header with the place for the copy button, and the colors. */
export function decorateCodeBlocksHtml(
    html: string,
    highlight?: CodeHighlighter | null,
) {
    if (!html || !/<pre[\s>]/i.test(html)) {
        return html;
    }

    const doc = new DOMParser().parseFromString(html, 'text/html');

    doc.querySelectorAll('pre').forEach((pre) => {
        if (pre.closest('.code_block')) {
            return;
        }

        const code = pre.querySelector('code');
        const language = normalizeCodeLanguage(
            languageFromClassName(code?.className) ||
                pre.getAttribute('data-language'),
        );

        const wrapper = doc.createElement('div');
        wrapper.className = 'code_block';

        const head = doc.createElement('div');
        head.className = 'code_block_head';

        const label = doc.createElement('span');
        label.className = 'code_block_lang';
        label.textContent = language || 'code';

        const slot = doc.createElement('div');
        slot.className = 'code_block_action';

        if (highlight && language) {
            const target = code ?? pre;
            const parts = highlight(collectText(target), language);
            target.replaceChildren(
                ...parts.map(({ text, className }) => {
                    if (!className) {
                        return doc.createTextNode(text);
                    }
                    const span = doc.createElement('span');
                    span.className = className;
                    span.textContent = text;
                    return span;
                }),
            );
        }

        head.append(label, slot);
        pre.replaceWith(wrapper);
        wrapper.append(head, pre);
    });

    return doc.body.innerHTML;
}
