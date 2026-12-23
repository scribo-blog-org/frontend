'use client';

import { useEffect, useState } from 'react';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
    $createLineBreakNode,
    $createTabNode,
    $getNodeByKey,
    $getRoot,
    $getSelection,
    $isRangeSelection,
    COMMAND_PRIORITY_HIGH,
    FORMAT_TEXT_COMMAND,
    PASTE_COMMAND,
    TextNode,
    type LexicalNode,
    type RangeSelection,
} from 'lexical';
import {
    $createCodeHighlightNode,
    $isCodeNode,
    registerCodeHighlighting,
    type CodeNode,
} from '@lexical/code';
import {
    INSERT_ORDERED_LIST_COMMAND,
    INSERT_UNORDERED_LIST_COMMAND,
} from '@lexical/list';
import { mergeRegister } from '@lexical/utils';

import CopyIcon from '../../../assets/svg/copy.svg';
import {
    CODE_TOKEN_KINDS,
    codeTokenClass,
    highlightCode,
} from '../../../content/codeHighlight';
import { PLAIN_LANGUAGE } from '../../../content/codeBlocks';
import CopyButton from '../CopyButton';
import DropDown from '../DropDown';

import '../../../styles/codeTokens.scss';

const CODE_LANGUAGES = [
    [PLAIN_LANGUAGE, 'Plain'],
    ['js', 'JavaScript'],
    ['ts', 'TypeScript'],
    ['tsx', 'TSX'],
    ['json', 'JSON'],
    ['html', 'HTML'],
    ['css', 'CSS'],
    ['python', 'Python'],
    ['bash', 'Bash'],
    ['sql', 'SQL'],
    ['java', 'Java'],
    ['c', 'C'],
    ['cpp', 'C++'],
    ['csharp', 'C#'],
    ['go', 'Go'],
    ['rust', 'Rust'],
    ['php', 'PHP'],
].map(([value, label]) => ({ value, label }));

/** Classes of the colored parts, for the editor theme. */
export const CODE_HIGHLIGHT_THEME = Object.fromEntries(
    CODE_TOKEN_KINDS.map((kind) => [kind, codeTokenClass(kind)]),
);

const $codeBlockOf = (node: LexicalNode) => {
    const top = node.getTopLevelElement();
    return $isCodeNode(top) ? top : null;
};

/** The whole selection is inside one code block. */
export const $isInCodeBlock = (selection: RangeSelection) => {
    const block = $codeBlockOf(selection.anchor.getNode());
    return block !== null && block.is($codeBlockOf(selection.focus.getNode()));
};

const codeTokenizer = {
    defaultLanguage: PLAIN_LANGUAGE,
    tokenize: () => [],
    $tokenize(block: CodeNode, language?: string): LexicalNode[] {
        return highlightCode(
            block.getTextContent(),
            language || PLAIN_LANGUAGE,
        ).flatMap(({ text, kind }) =>
            text
                .split(/(\n|\t)/)
                .filter(Boolean)
                .map((piece) => {
                    if (piece === '\n') {
                        return $createLineBreakNode();
                    }
                    return piece === '\t'
                        ? $createTabNode()
                        : $createCodeHighlightNode(piece, kind);
                }),
        );
    },
};

// Ordinary text inside a block becomes code text, which has no format and is
// not looked through for links. It has to happen before the auto links: they
// and the code would undo each other forever.
function $toCodeText(node: TextNode) {
    if (!$isCodeNode(node.getParent())) {
        return;
    }

    const key = node.getKey();
    const selection = $getSelection();
    const points = $isRangeSelection(selection)
        ? [selection.anchor, selection.focus]
              .filter((point) => point.key === key)
              .map((point) => ({ point, offset: point.offset }))
        : [];
    const code = $createCodeHighlightNode(node.getTextContent());

    node.replace(code);
    points.forEach(({ point, offset }) =>
        point.set(code.getKey(), offset, 'text'),
    );
}

// Code has no bold, italic or lists, and pasted code comes in as plain text.
function registerPlainCode(editor: any) {
    const $blockList = () => {
        const selection = $getSelection();
        return (
            $isRangeSelection(selection) &&
            selection.getNodes().some((node) => $codeBlockOf(node) !== null)
        );
    };

    return mergeRegister(
        editor.registerCommand(
            FORMAT_TEXT_COMMAND,
            () => {
                const selection = $getSelection();
                return (
                    $isRangeSelection(selection) && $isInCodeBlock(selection)
                );
            },
            COMMAND_PRIORITY_HIGH,
        ),
        editor.registerCommand(
            INSERT_UNORDERED_LIST_COMMAND,
            $blockList,
            COMMAND_PRIORITY_HIGH,
        ),
        editor.registerCommand(
            INSERT_ORDERED_LIST_COMMAND,
            $blockList,
            COMMAND_PRIORITY_HIGH,
        ),
        editor.registerCommand(
            PASTE_COMMAND,
            (event: ClipboardEvent) => {
                const selection = $getSelection();
                const text = event.clipboardData?.getData('text/plain');
                if (
                    !text ||
                    !$isRangeSelection(selection) ||
                    !$isInCodeBlock(selection)
                ) {
                    return false;
                }
                event.preventDefault();
                selection.insertRawText(text.replace(/\r\n?/g, '\n'));
                return true;
            },
            COMMAND_PRIORITY_HIGH,
        ),
        editor.registerNodeTransform(TextNode, $toCodeText),
    );
}

type BlockTools = {
    key: string;
    language: string;
    top: number;
    left: number;
    width: number;
};

// The place inside the editor body. Offsets, unlike getBoundingClientRect, do
// not depend on the scroll or on the scale of an opening modal.
function placeInside(element: HTMLElement, container: HTMLElement) {
    let top = 0;
    let left = 0;
    let current: HTMLElement | null = element;

    while (current && current !== container) {
        top += current.offsetTop;
        left += current.offsetLeft;
        current = current.offsetParent as HTMLElement | null;
    }

    return { top, left, width: element.offsetWidth };
}

/** Highlighting, plain-text input and the language and copy buttons. */
const CodeBlockPlugin = () => {
    const [editor] = useLexicalComposerContext();
    const [blocks, setBlocks] = useState<BlockTools[]>([]);

    useEffect(
        () =>
            mergeRegister(
                registerCodeHighlighting(editor, codeTokenizer),
                registerPlainCode(editor),
            ),
        [editor],
    );

    useEffect(() => {
        const observed = new Set<Element>();

        const measure = () => {
            const container = editor.getRootElement()?.parentElement;
            const next: BlockTools[] = [];
            const elements = new Set<Element>();

            if (container) {
                elements.add(container);
                editor.getEditorState().read(() => {
                    $getRoot()
                        .getChildren()
                        .forEach((node) => {
                            const element = editor.getElementByKey(
                                node.getKey(),
                            );
                            if (!$isCodeNode(node) || !element) {
                                return;
                            }
                            elements.add(element);
                            next.push({
                                key: node.getKey(),
                                language: node.getLanguage() || PLAIN_LANGUAGE,
                                ...placeInside(element, container),
                            });
                        });
                });
            }

            observed.forEach((element) => {
                if (!elements.has(element)) {
                    observer.unobserve(element);
                    observed.delete(element);
                }
            });
            elements.forEach((element) => {
                if (!observed.has(element)) {
                    observed.add(element);
                    observer.observe(element);
                }
            });

            setBlocks((current) =>
                JSON.stringify(current) === JSON.stringify(next)
                    ? current
                    : next,
            );
        };

        const observer = new ResizeObserver(measure);
        const offUpdate = editor.registerUpdateListener(measure);
        measure();

        return () => {
            offUpdate();
            observer.disconnect();
        };
    }, [editor]);

    const readCode = (key: string) =>
        editor.getEditorState().read(() => {
            const node = $getNodeByKey(key);
            return $isCodeNode(node) ? node.getTextContent() : '';
        });

    const changeLanguage = (key: string, language: string) => {
        editor.update(() => {
            const node = $getNodeByKey(key);
            if ($isCodeNode(node)) {
                node.setLanguage(language);
            }
        });
    };

    return blocks.map(({ key, language, top, left, width }) => (
        <div
            key={key}
            className="text_editor_code_tools"
            style={{ top, left, width }}
        >
            <DropDown
                floating
                className="text_editor_language"
                options={CODE_LANGUAGES}
                value={language}
                onChange={(next: string) => changeLanguage(key, next)}
            />
            <CopyButton
                size="sm"
                icon={<CopyIcon />}
                text={() => readCode(key)}
            />
        </div>
    ));
};

export default CodeBlockPlugin;
