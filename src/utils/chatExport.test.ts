import { describe, expect, it } from 'vitest';

import { chatExportName } from './chatExport';

const date = new Date(2026, 11, 4);

describe('chatExportName', () => {
    it('keeps letters of any language and drops what files cannot have', () => {
        expect(chatExportName('Team / Київ: "2"', date)).toBe(
            'scribo-chat-Team-Київ-2-2026-12-04.json',
        );
    });

    it('leaves the name out when nothing of it remains', () => {
        expect(chatExportName('🔥🔥', date)).toBe(
            'scribo-chat-2026-12-04.json',
        );
        expect(chatExportName(undefined, date)).toBe(
            'scribo-chat-2026-12-04.json',
        );
    });

    it('cuts a long name', () => {
        expect(chatExportName('a'.repeat(80), date)).toBe(
            `scribo-chat-${'a'.repeat(40)}-2026-12-04.json`,
        );
    });
});
