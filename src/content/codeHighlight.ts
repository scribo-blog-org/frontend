import Prism from 'prismjs';
import 'prismjs/components/prism-clike';
import 'prismjs/components/prism-markup';
import 'prismjs/components/prism-css';
import 'prismjs/components/prism-css-extras';
import 'prismjs/components/prism-javascript';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-jsx';
import 'prismjs/components/prism-tsx';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-bash';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-java';
import 'prismjs/components/prism-c';
import 'prismjs/components/prism-cpp';
import 'prismjs/components/prism-csharp';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-markup-templating';
import 'prismjs/components/prism-php';

// Otherwise Prism rewrites every code block of the page by itself on load.
Prism.manual = true;

/** One color each; the values are the --code-* variables of the theme. */
export const CODE_TOKEN_KINDS = [
    'comment',
    'string',
    'number',
    'keyword',
    'control',
    'function',
    'type',
    'variable',
    'constant',
    'tag',
    'attribute',
    'selector',
    'regex',
    'muted',
] as const;

export type CodeTokenKind = (typeof CODE_TOKEN_KINDS)[number];

export type CodePart = { text: string; kind?: CodeTokenKind };

export const codeTokenClass = (kind: CodeTokenKind) =>
    `code_token code_token_${kind}`;

// Prism leaves plain names without a token; in these languages they are
// variables. In the others (SQL, Bash, markup) they are just words.
const LANGUAGES_WITH_VARIABLES = new Set([
    'js',
    'javascript',
    'jsx',
    'ts',
    'typescript',
    'tsx',
    'python',
    'py',
    'java',
    'c',
    'cpp',
    'csharp',
    'cs',
    'go',
    'rust',
    'php',
]);

const CONTROL_KEYWORDS = new Set(
    (
        'if else elif elseif endif switch case default match for foreach while ' +
        'do loop break continue goto return yield try catch except finally ' +
        'throw raise await import export from pass then fi esac done'
    ).split(' '),
);

const KIND_BY_TYPE: Record<string, CodeTokenKind> = {
    comment: 'comment',
    prolog: 'comment',
    cdata: 'comment',
    shebang: 'comment',
    string: 'string',
    char: 'string',
    'attr-value': 'string',
    'template-string': 'string',
    'triple-quoted-string': 'string',
    'string-interpolation': 'string',
    number: 'number',
    unit: 'number',
    hexcode: 'number',
    color: 'number',
    boolean: 'keyword',
    null: 'keyword',
    doctype: 'keyword',
    'lifetime-annotation': 'keyword',
    interpolation: 'variable',
    'interpolation-punctuation': 'keyword',
    'template-punctuation': 'string',
    'script-punctuation': 'keyword',
    directive: 'control',
    'directive-hash': 'control',
    preprocessor: 'control',
    rule: 'control',
    function: 'function',
    'function-variable': 'function',
    decorator: 'function',
    annotation: 'function',
    attribute: 'function',
    'class-name': 'type',
    namespace: 'type',
    variable: 'variable',
    'assign-left': 'variable',
    property: 'variable',
    'literal-property': 'variable',
    constant: 'constant',
    symbol: 'constant',
    tag: 'tag',
    'attr-name': 'attribute',
    selector: 'selector',
    regex: 'regex',
};

// Code inside another token: it doesn't take the color of what surrounds it.
const CODE_INSIDE = new Set([
    'interpolation',
    'parameter',
    'expression',
    'script',
    'closure-params',
]);

const NAME = /([\p{L}_$][\p{L}\p{N}_$]*)/u;

type Context = { language: string; kind?: CodeTokenKind; variables: boolean };

function kindOfToken(
    token: Prism.Token,
    { language, kind }: Context,
): CodeTokenKind | undefined {
    const { type } = token;
    const text = typeof token.content === 'string' ? token.content : '';

    if (CODE_INSIDE.has(type) || type === 'plain-text') {
        return undefined;
    }
    if (type === 'keyword') {
        if (language === 'python' && text === 'print') {
            return 'function';
        }
        return language !== 'sql' && CONTROL_KEYWORDS.has(text)
            ? 'control'
            : 'keyword';
    }
    if (type === 'builtin') {
        return language === 'python' || language === 'bash'
            ? 'function'
            : 'type';
    }
    if (type === 'macro') {
        return language === 'rust' ? 'function' : undefined;
    }
    if (type === 'punctuation' || type === 'operator') {
        if (kind === 'tag') {
            return 'muted';
        }
        return kind === 'string' && text !== '=' ? 'string' : undefined;
    }

    return KIND_BY_TYPE[type] ?? kind;
}

function kindOfName(name: string): CodeTokenKind {
    if (/^[A-Z][A-Z0-9_]+$/.test(name)) {
        return 'constant';
    }
    return /^[A-Z]/.test(name) ? 'type' : 'variable';
}

function collectParts(
    stream: Prism.TokenStream,
    context: Context,
    parts: CodePart[],
) {
    const push = (text: string, kind?: CodeTokenKind) => {
        const last = parts[parts.length - 1];
        if (last && last.kind === kind) {
            last.text += text;
        } else if (text) {
            parts.push({ text, kind });
        }
    };

    if (typeof stream === 'string') {
        if (context.kind || !context.variables) {
            push(stream, context.kind);
            return;
        }
        // Every odd item is a name caught by the group.
        stream.split(NAME).forEach((text, index) => {
            push(text, index % 2 ? kindOfName(text) : undefined);
        });
        return;
    }

    if (Array.isArray(stream)) {
        stream.forEach((token) => collectParts(token, context, parts));
        return;
    }

    let variables = context.variables;
    if (stream.type === 'plain-text') {
        variables = false;
    } else if (CODE_INSIDE.has(stream.type)) {
        variables = true;
    }

    collectParts(
        stream.content,
        {
            language: context.language,
            kind: kindOfToken(stream, context),
            variables,
        },
        parts,
    );
}

/** Splits the code into colored parts; joined back they give the same text. */
export function highlightCode(code: string, language: string): CodePart[] {
    const grammar = Object.hasOwn(Prism.languages, language)
        ? Prism.languages[language]
        : null;

    if (!code || !grammar || typeof grammar === 'function') {
        return code ? [{ text: code }] : [];
    }

    const parts: CodePart[] = [];
    collectParts(
        Prism.tokenize(code, grammar),
        { language, variables: LANGUAGES_WITH_VARIABLES.has(language) },
        parts,
    );
    return parts;
}
