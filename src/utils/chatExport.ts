const MAX_NAME = 40;

/** "Team / Kyiv" on 2026-12-24 → "scribo-chat-Team-Kyiv-2026-12-24.json". */
export const chatExportName = (title: string | undefined, date: Date) => {
    const name = [...(title ?? '').replace(/[^\p{L}\p{N}_]+/gu, '-')]
        .slice(0, MAX_NAME)
        .join('')
        .replace(/^-+|-+$/g, '');

    const day = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0'),
    ].join('-');

    return `${['scribo-chat', name, day].filter(Boolean).join('-')}.json`;
};
