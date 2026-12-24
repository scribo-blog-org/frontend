'use client';

import { LexicalComposer } from '@lexical/react/LexicalComposer';
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin';
import { ContentEditable } from '@lexical/react/LexicalContentEditable';
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin';
import { ListPlugin } from '@lexical/react/LexicalListPlugin';
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin';
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin';
import {
    $createLineBreakNode,
    $createParagraphNode,
    $createTextNode,
    $getRoot,
    $getSelection,
    $isParagraphNode,
    $isRangeSelection,
    $isTextNode,
    $setSelection,
    FORMAT_TEXT_COMMAND,
    TextNode,
    type LexicalNode,
    type RangeSelection,
} from 'lexical';
import { $generateHtmlFromNodes, $generateNodesFromDOM } from '@lexical/html';
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext';
import {
    INSERT_UNORDERED_LIST_COMMAND,
    INSERT_ORDERED_LIST_COMMAND,
    ListItemNode,
    ListNode,
    REMOVE_LIST_COMMAND,
} from '@lexical/list';
import { AutoLinkNode, LinkNode, TOGGLE_LINK_COMMAND } from '@lexical/link';
import {
    AutoLinkPlugin,
    createLinkMatcherWithRegExp,
} from '@lexical/react/LexicalAutoLinkPlugin';
import {
    $createCodeNode,
    $isCodeNode,
    CodeHighlightNode,
    CodeNode,
} from '@lexical/code';
import { $setBlocksType } from '@lexical/selection';
import { $getNearestNodeOfType } from '@lexical/utils';

import { parseHttpUrl } from '../../../utils/embed';

import { HashtagNode } from './HashtagNode';
import { MentionNode } from './MentionNode';

import HashtagPlugin from './HashtagPlugin';
import HashtagSuggestPlugin from './HashtagSuggestPlugin';
import MentionPlugin from './MentionPlugin';
import MentionSuggestPlugin from './MentionSuggestPlugin';
import CodeBlockPlugin, {
    $isInCodeBlock,
    CODE_HIGHLIGHT_THEME,
} from './CodeBlockPlugin';

import './TextEditorField.scss';
import Tabs from '../Tabs';
import Tooltip from '../Tooltip/index';

import BoldText from '../../../assets/svg/bold-text.svg';
import ItalicText from '../../../assets/svg/italic-text.svg';
import MarkList from '../../../assets/svg/mark-list-icon.svg';
import NumList from '../../../assets/svg/num-list-icon.svg';
import CodeBlockIcon from '../../../assets/svg/code-block.svg';

import { useRef, useState, useEffect } from 'react';
import {
    exportCodeBlocksHtml,
    importCodeBlocksHtml,
} from '../../../content/codeBlocks';

const URL_REGEX = /(?:https?:\/\/|www\.)[^\s<>"'`]+[^\s<>"'`.,;:!?)\]}]/i;

const AUTO_LINK_MATCHERS = [
    createLinkMatcherWithRegExp(URL_REGEX, (text: string) =>
        /^https?:\/\//i.test(text) ? text : `https://${text}`,
    ),
];

function AutoLinkInCodePlugin() {
    const [editor] = useLexicalComposerContext();

    useEffect(() => {
        const unwrap = (node: any) => {
            if (node.getParent()?.getType() !== 'code') {
                return;
            }
            node.getChildren().forEach((child: any) =>
                node.insertBefore(child),
            );
            node.remove();
        };

        const offAuto = editor.registerNodeTransform(AutoLinkNode, unwrap);
        const offLink = editor.registerNodeTransform(LinkNode, unwrap);

        return () => {
            offAuto();
            offLink();
        };
    }, [editor]);

    return null;
}

type EditorApi = {
    capture: () => boolean;
    applyLink: (url: string) => boolean;
    insertText: (text: string) => void;
    focus: () => void;
};

function EditorApiPlugin({
    apiRef,
}: {
    apiRef?: { current: EditorApi | null };
}) {
    const [editor] = useLexicalComposerContext();

    useEffect(() => {
        if (!apiRef) {
            return;
        }

        let saved: any = null;

        const restore = () => {
            if (!saved) {
                return;
            }
            try {
                $setSelection(saved.clone());
            } catch {
                saved = null;
            }
        };

        apiRef.current = {
            capture() {
                let selected = false;
                saved = null;
                editor.getEditorState().read(() => {
                    const selection = $getSelection();
                    if (!$isRangeSelection(selection)) {
                        return;
                    }
                    saved = selection.clone();
                    const top = selection.anchor.getNode().getTopLevelElement();
                    selected =
                        !selection.isCollapsed() &&
                        selection.getTextContent().trim() !== '' &&
                        !$isCodeNode(top);
                });
                return selected;
            },
            applyLink(url: string) {
                const typed = String(url || '').trim();
                const parsed = parseHttpUrl(typed);
                if (!parsed) {
                    return false;
                }
                editor.update(restore, { discrete: true });
                editor.dispatchCommand(TOGGLE_LINK_COMMAND, {
                    url: /^https?:\/\//i.test(typed) ? typed : parsed.href,
                    target: '_blank',
                    rel: 'noopener noreferrer',
                });
                editor.focus();
                return true;
            },
            insertText(text: string) {
                editor.update(
                    () => {
                        restore();
                        let selection = $getSelection();
                        if (!$isRangeSelection(selection)) {
                            $getRoot().selectEnd();
                            selection = $getSelection();
                        }
                        if (!$isRangeSelection(selection)) {
                            return;
                        }
                        const { anchor } = selection;
                        const node = anchor.getNode();
                        const previous =
                            $isTextNode(node) && anchor.offset > 0
                                ? node.getTextContent()[anchor.offset - 1]
                                : '';
                        const lead =
                            previous && !/\s/.test(previous) ? ' ' : '';
                        selection.insertText(`${lead}${text} `);
                    },
                    { discrete: true },
                );
                editor.focus();
            },
            focus() {
                editor.focus();
            },
        };

        return () => {
            apiRef.current = null;
        };
    }, [editor, apiRef]);

    return null;
}

const editorConfig = {
    namespace: 'TextEditor',
    theme: {
        text: {
            bold: 'text_editor_bold',
            italic: 'text_editor_italic',
            code: 'text_editor_inline_code',
        },
        link: 'text_editor_link',
        hashtag: 'hashtag',
        mention: 'mention',
        code: 'text_editor_code',
        codeHighlight: CODE_HIGHLIGHT_THEME,
        list: {
            ul: 'text_editor_ul',
            ol: 'text_editor_ol',
        },
    },
    onError(error: any) {
        throw error;
    },
    nodes: [
        TextNode,
        HashtagNode,
        MentionNode,
        ListNode,
        ListItemNode,
        LinkNode,
        AutoLinkNode,
        CodeNode,
        CodeHighlightNode,
    ],
};

function readHtml(editorState: any, editor: any): string {
    return editorState.read(() => {
        const root = $getRoot();
        const text = root.getTextContent().trim();
        const hasCode = root
            .getChildren()
            .some((node: any) => node.getType() === 'code');

        if (text === '' && !hasCode) {
            return '';
        }

        return exportCodeBlocksHtml($generateHtmlFromNodes(editor));
    });
}

function InitialHtmlPlugin({ html, onLoad }: any) {
    const [editor] = useLexicalComposerContext();
    const initializedRef = useRef(false);
    const onLoadRef = useRef(onLoad);

    useEffect(() => {
        onLoadRef.current = onLoad;
    }, [onLoad]);

    useEffect(() => {
        if (initializedRef.current) return;
        if (!html) return;

        initializedRef.current = true;

        editor.update(
            () => {
                const root = $getRoot();
                root.clear();

                const parser = new DOMParser();
                const dom = parser.parseFromString(
                    importCodeBlocksHtml(html),
                    'text/html',
                );
                const nodes = $generateNodesFromDOM(editor, dom);

                root.append(...nodes);
            },
            {
                onUpdate: () =>
                    onLoadRef.current?.(
                        readHtml(editor.getEditorState(), editor),
                    ),
            },
        );
    }, [editor, html]);

    return null;
}

type TextStyles = {
    bold: boolean;
    italic: boolean;
    list: string | null;
    link: boolean;
    code: boolean;
};

const NO_STYLES: TextStyles = {
    bold: false,
    italic: false,
    list: null,
    link: false,
    code: false,
};

// What the toolbar shows as on: the styles of the whole selection, or of the
// text typed next when nothing is selected.
function $readTextStyles(selection: RangeSelection): TextStyles {
    if ($isInCodeBlock(selection)) {
        return { ...NO_STYLES, code: true };
    }

    const listAt = (node: LexicalNode) =>
        $getNearestNodeOfType(node, ListNode)?.getListType() ?? null;
    const list = listAt(selection.anchor.getNode());
    const inLink = (node: LexicalNode) =>
        $getNearestNodeOfType(node, LinkNode) !== null;

    return {
        bold: selection.hasFormat('bold'),
        italic: selection.hasFormat('italic'),
        list: list === listAt(selection.focus.getNode()) ? list : null,
        link:
            inLink(selection.anchor.getNode()) &&
            inLink(selection.focus.getNode()),
        code: false,
    };
}

const EditorToolbar = ({
    compact = false,
    leading = null,
    trailing = null,
    onLinkActive,
}: any) => {
    const [editor] = useLexicalComposerContext();
    const [styles, setStyles] = useState<TextStyles>(NO_STYLES);

    useEffect(() => {
        return editor.registerUpdateListener(({ editorState }: any) => {
            editorState.read(() => {
                const selection = $getSelection();
                const next = $isRangeSelection(selection)
                    ? $readTextStyles(selection)
                    : NO_STYLES;
                setStyles((current) =>
                    current.bold === next.bold &&
                    current.italic === next.italic &&
                    current.list === next.list &&
                    current.link === next.link &&
                    current.code === next.code
                        ? current
                        : next,
                );
            });
        });
    }, [editor]);

    useEffect(() => {
        onLinkActive?.(styles.link);
    }, [onLinkActive, styles.link]);

    const toggleCodeBlock = () => {
        editor.update(() => {
            const selection = $getSelection();
            if (!$isRangeSelection(selection)) {
                return;
            }
            const top = selection.anchor.getNode().getTopLevelElement();
            if ($isCodeNode(top)) {
                $setBlocksType(selection, () => $createParagraphNode());
                return;
            }

            const sameBlock =
                $isParagraphNode(top) &&
                top.is(selection.focus.getNode().getTopLevelElement());

            if (!sameBlock) {
                $setBlocksType(selection, () => $createCodeNode());
                return;
            }

            const text = selection.isCollapsed()
                ? ''
                : selection.getTextContent();

            if (text) {
                selection.removeText();
            }
            selection.insertParagraph();

            const after = selection.anchor.getNode().getTopLevelElement();
            if (!after) {
                return;
            }

            const code = $createCodeNode();
            text.split('\n').forEach((line, index) => {
                if (index > 0) {
                    code.append($createLineBreakNode());
                }
                if (line) {
                    code.append($createTextNode(line));
                }
            });
            after.insertBefore(code);

            const before = code.getPreviousSibling();
            if ($isParagraphNode(before) && before.getTextContentSize() === 0) {
                before.remove();
            }

            code.selectEnd();
        });
        editor.focus();
    };

    const toolClass = (active: boolean) =>
        `app-transition${active ? ' text_editor_tool_active' : ''}`;

    const formatTools = (
        <>
            <Tooltip text="Bold">
                <button
                    type="button"
                    aria-pressed={styles.bold}
                    disabled={styles.code}
                    className={`text_editor_body_top_side_toolbar_bold ${toolClass(styles.bold)}`}
                    onClick={() =>
                        editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'bold')
                    }
                >
                    <BoldText />
                </button>
            </Tooltip>

            <Tooltip text="Italic">
                <button
                    type="button"
                    aria-pressed={styles.italic}
                    disabled={styles.code}
                    className={toolClass(styles.italic)}
                    onClick={() =>
                        editor.dispatchCommand(FORMAT_TEXT_COMMAND, 'italic')
                    }
                >
                    <ItalicText />
                </button>
            </Tooltip>

            <Tooltip text="Bulleted list">
                <button
                    type="button"
                    aria-pressed={styles.list === 'bullet'}
                    disabled={styles.code}
                    className={toolClass(styles.list === 'bullet')}
                    onClick={() =>
                        editor.dispatchCommand(
                            styles.list === 'bullet'
                                ? REMOVE_LIST_COMMAND
                                : INSERT_UNORDERED_LIST_COMMAND,
                            undefined,
                        )
                    }
                >
                    <MarkList />
                </button>
            </Tooltip>

            <Tooltip text="Numbered list">
                <button
                    type="button"
                    aria-pressed={styles.list === 'number'}
                    disabled={styles.code}
                    className={toolClass(styles.list === 'number')}
                    onClick={() =>
                        editor.dispatchCommand(
                            styles.list === 'number'
                                ? REMOVE_LIST_COMMAND
                                : INSERT_ORDERED_LIST_COMMAND,
                            undefined,
                        )
                    }
                >
                    <NumList />
                </button>
            </Tooltip>
        </>
    );

    const codeTool = (
        <Tooltip text="Code block">
            <button
                type="button"
                aria-pressed={styles.code}
                className={toolClass(styles.code)}
                onClick={toggleCodeBlock}
            >
                <CodeBlockIcon />
            </button>
        </Tooltip>
    );

    return (
        <div
            className={`text_editor_body_top_side_tools${compact ? ' text_editor_tools_compact' : ''}`}
        >
            <div className="text_editor_body_top_side_toolbar app-transition">
                {compact ? (
                    <>
                        {leading}
                        {formatTools}
                        {codeTool}
                    </>
                ) : (
                    <>
                        {formatTools}
                        {codeTool}
                    </>
                )}

                {trailing}
            </div>
        </div>
    );
};

function EditablePlugin({ editable }: any) {
    const [editor] = useLexicalComposerContext();

    useEffect(() => {
        editor.setEditable(editable);
    }, [editor, editable]);

    return null;
}

export default function TextEditor({
    initialHtml,
    // The initial content as the editor writes it, before any edits.
    onLoad,
    onChange,
    error,
    onFocus,
    disabled = false,
    variant = 'field',
    placeholder,
    toolbarLeading = null,
    toolbarTrailing = null,
    belowEditor = null,
    editorApiRef,
    // Whether the cursor stands on a link.
    onLinkActive,
}: any) {
    const [switcherActiveIndex, setSwitcherActiveIndex] = useState<any>(0);
    const compose = variant === 'compose';

    const toolbar = (
        <EditorToolbar
            compact={compose}
            leading={toolbarLeading}
            trailing={toolbarTrailing}
            onLinkActive={onLinkActive}
        />
    );

    return (
        <LexicalComposer
            initialConfig={
                {
                    ...editorConfig,
                    editorState: undefined,
                } as any
            }
        >
            <EditorApiPlugin apiRef={editorApiRef} />
            <EditablePlugin
                editable={!disabled && (compose || switcherActiveIndex === 0)}
            />
            <div
                className={`text_editor app-transition${disabled ? ' text_editor_disabled' : ''}${compose ? ' text_editor_compose' : ''}`}
            >
                <div
                    className={`text_editor_body ${error ? 'incorrect_field' : ''} app-transition`}
                >
                    {compose ? null : (
                        <div className="text_editor_body_top_side app-transition">
                            {toolbar}
                            <Tabs
                                variant="segmented"
                                label="Editor mode"
                                activeKey={switcherActiveIndex}
                                onChange={setSwitcherActiveIndex}
                                items={[
                                    { key: 0, title: 'Edit' },
                                    { key: 1, title: 'Preview' },
                                ]}
                            />
                        </div>
                    )}
                    <RichTextPlugin
                        ErrorBoundary={undefined as any}
                        placeholder={
                            placeholder ? (
                                <div className="text_editor_placeholder">
                                    {placeholder}
                                </div>
                            ) : null
                        }
                        contentEditable={
                            <ContentEditable
                                className="text_editor_body_input"
                                onFocus={(e: any) => onFocus?.(e)}
                            />
                        }
                    />
                    <HistoryPlugin />
                    <ListPlugin />
                    <LinkPlugin
                        validateUrl={(url: string) =>
                            /^https?:\/\//i.test(url.trim()) &&
                            parseHttpUrl(url) !== null
                        }
                        attributes={{
                            target: '_blank',
                            rel: 'noopener noreferrer',
                        }}
                    />
                    {/* Before the auto links, see $toCodeText. */}
                    <CodeBlockPlugin />
                    <AutoLinkPlugin matchers={AUTO_LINK_MATCHERS} />
                    <AutoLinkInCodePlugin />
                    <HashtagPlugin />
                    <MentionPlugin />
                    <HashtagSuggestPlugin enabled={switcherActiveIndex === 0} />
                    <MentionSuggestPlugin enabled={switcherActiveIndex === 0} />

                    <OnChangePlugin
                        onChange={(editorState: any, editor: any) =>
                            onChange?.(readHtml(editorState, editor))
                        }
                    />
                </div>
                {compose ? belowEditor : null}
                {compose ? (
                    <div className="text_editor_compose_toolbar">{toolbar}</div>
                ) : null}
            </div>
            {/* Last, so that links, mentions and hashtags are already handled
                when the content loads and onLoad gets the final markup. */}
            <InitialHtmlPlugin html={initialHtml} onLoad={onLoad} />
        </LexicalComposer>
    );
}
