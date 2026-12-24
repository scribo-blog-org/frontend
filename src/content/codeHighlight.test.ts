import { describe, expect, it } from 'vitest';

import { highlightCode } from './codeHighlight';

const kindOf = (code: string, language: string, text: string) =>
    highlightCode(code, language).find((part) => part.text === text)?.kind;

const SAMPLES: Record<string, string> = {
    js: 'const a = `x ${b.c}`;\n\tif (a) return /re/g; // note',
    ts: 'interface A<T> { b?: string }\nexport const c: A<number> = {};',
    tsx: 'const A = () => <B c="d" e={f}>it is text {g}</B>;',
    json: '{"a": [1, true, null, "b"]}',
    html: '<!doctype html>\n<a href="b">c &amp; d</a><script>let e = 1;</script>',
    css: '.a:hover { color: #fff; width: calc(1px + 2em); }',
    python: '@dec\ndef a(b):\n    print(f"{b!r} c")\n    return None',
    bash: '#!/bin/bash\nif [ -f "$A" ]; then echo $A; fi',
    sql: "SELECT a FROM b WHERE c = 'd' -- e",
    java: 'import java.util.List;\nclass A { @Override public int b() { return 1; } }',
    c: '#include <stdio.h>\n#define A 1\nint main(void) { return A; }',
    cpp: 'std::vector<int> a; auto b = [&](int c) { return c; };',
    csharp: 'using System;\nvar a = $"b {c}"; List<string> d;',
    go: 'func a(b string) error { return nil }',
    rust: 'fn a<\'b>(c: &\'b str) { println!("{}", c); }',
    php: '<?php\nif ($a) { echo "b $c"; }',
    plain: 'if a then b',
    unknown: 'if a then b',
    constructor: 'if a then b',
};

describe('highlightCode', () => {
    it.each(Object.entries(SAMPLES))(
        'keeps the text of %s',
        (language, code) => {
            const parts = highlightCode(code, language);
            expect(parts.map((part) => part.text).join('')).toBe(code);
        },
    );

    it.each(
        Object.entries(SAMPLES).filter(
            ([language]) =>
                !['plain', 'unknown', 'constructor'].includes(language),
        ),
    )('colors %s', (language, code) => {
        const kinds = new Set(
            highlightCode(code, language).map((part) => part.kind),
        );
        expect(kinds.size).toBeGreaterThan(2);
    });

    it('gives control flow, declarations and variables their own colors', () => {
        const code = 'const total = 1;\nif (total) { run(total); }';
        expect(kindOf(code, 'js', 'const')).toBe('keyword');
        expect(kindOf(code, 'js', 'if')).toBe('control');
        expect(kindOf(code, 'js', 'total')).toBe('variable');
        expect(kindOf(code, 'js', 'run')).toBe('function');
        expect(kindOf(code, 'js', '1')).toBe('number');
    });

    it('colors code inside a template string as code', () => {
        const code = 'const a = `x ${value} y`;';
        expect(kindOf(code, 'js', '`x ')).toBe('string');
        expect(kindOf(code, 'js', 'value')).toBe('variable');
    });

    it('leaves text between JSX tags uncolored', () => {
        const parts = highlightCode('const a = <b>some words</b>;', 'tsx');
        expect(
            parts.find((part) => part.text.includes('some words'))?.kind,
        ).toBeUndefined();
    });

    it('leaves plain and unknown languages uncolored', () => {
        expect(highlightCode('if a', 'plain')).toEqual([{ text: 'if a' }]);
        expect(highlightCode('if a', 'unknown')).toEqual([{ text: 'if a' }]);
        expect(highlightCode('', 'js')).toEqual([]);
    });
});
