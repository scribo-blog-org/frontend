'use client';

import {
    type FocusEvent,
    type KeyboardEvent as ReactKeyboardEvent,
    type MutableRefObject,
    useCallback,
    useContext,
    useEffect,
    useRef,
    useState,
} from 'react';

import { AppContext } from '@/providers/AppProviders';

import UserAvatar from '../UserBadge/UserAvatar';
import TextEditorField from '../Ui/TextEditorField';
import PrimaryButton from '../Ui/PrimaryButton';
import ActionButton from '../Ui/ActionButton';
import ConfirmDialog from '../Ui/ConfirmDialog';
import IconButton from '../Ui/IconButton';
import Tooltip from '../Ui/Tooltip';
import { hasOpenLayers, useLayer } from '../Ui/layers';
import MediaTile from './MediaTile';
import MediaViewer, { type MediaViewerItem } from '../MediaViewer';

import { fetchLinkPreview } from '../../api/linkPreview.api';
import { classifyLink, type LinkInfo } from '../../utils/embed';
import {
    asDetectedMedia,
    decideLinkAction,
    linkHref,
} from '../../utils/linkAction';
import { captureVideoFrame } from '../../utils/videoFrame';
import { mediaUrl } from '../../utils/image';
import {
    MAX_MEDIA_BYTES,
    MEDIA_ACCEPT,
    formatBytes,
    mediaKindFromMime,
    validateMediaFile,
} from '../../utils/media';
import {
    MAX_MEDIA_ITEMS,
    buildPostFormData,
    canPublish,
    mediaThumbnail,
    totalUploadBytes,
    type ComposerTile,
    type PostMediaItem,
} from '../../utils/postMedia';

import MediaInsertIcon from '../../assets/svg/media-insert.svg';
import LinkIcon from '../../assets/svg/link-icon.svg';
import CrossIcon from '../../assets/svg/cross-icon.svg';

import './PostComposer.scss';

export type ComposerCloseGuard = MutableRefObject<(() => boolean) | null>;

type PostComposerProps = {
    mode: 'create' | 'edit';
    /**
     * `page` draws its own header with a close button; `modal` relies on the
     * global modal header and exposes its close check through `closeGuardRef`;
     * `inline` sits in the feed as one line and unfolds on focus.
     */
    variant?: 'page' | 'modal' | 'inline';
    closeGuardRef?: ComposerCloseGuard;
    /** Tells the owner whether there are unsaved changes. */
    dirtyRef?: MutableRefObject<boolean>;
    initialHtml?: string;
    initialMedia?: PostMediaItem[];
    submitting?: boolean;
    onSubmit: (value: {
        formData: FormData;
        onProgress: (percent: number) => void;
        signal: AbortSignal;
    }) => Promise<unknown> | void;
    onCancel: () => void;
};

type ConfirmKind = 'discard' | 'upload';

const CONFIRM_COPY: Record<
    ConfirmKind,
    {
        title: string;
        subtitle: string;
        keep: string;
        confirm: string;
    }
> = {
    discard: {
        title: 'Discard this post?',
        subtitle: 'Your changes will be lost. This cannot be undone.',
        keep: 'Keep editing',
        confirm: 'Discard',
    },
    upload: {
        title: 'Cancel the upload?',
        subtitle:
            'The post will not be published. Uploaded files are discarded.',
        keep: 'Keep uploading',
        confirm: 'Cancel upload',
    },
};

let tileCounter = 0;
const nextKey = () => `m${Date.now().toString(36)}${(tileCounter += 1)}`;

const isBlobUrl = (value: string) => value.startsWith('blob:');

function tilesFromMedia(media: PostMediaItem[]): ComposerTile[] {
    return media.map((item) => ({
        key: nextKey(),
        status: item.type === 'embed' ? 'embed' : 'existing',
        kind: item.type,
        size: item.size || 0,
        previewUrl: mediaThumbnail(item) ? mediaUrl(mediaThumbnail(item)) : '',
        payload: item,
    }));
}

type UrlPreview = {
    status: 'loading' | 'ok' | 'text';
    kind: ComposerTile['kind'];
    label: string;
    image: string;
};

function directKind(info: LinkInfo): ComposerTile['kind'] {
    if (info.kind === 'video') {
        return 'video';
    }
    return /\.gif$/i.test(new URL(info.url).pathname) ? 'gif' : 'image';
}

function previewFromInfo(info: LinkInfo): UrlPreview | null {
    switch (info.kind) {
        case 'youtube':
            return {
                status: 'ok',
                kind: 'embed',
                label: 'YouTube video',
                image: info.thumbnail || '',
            };
        case 'vimeo':
            return {
                status: 'ok',
                kind: 'embed',
                label: 'Vimeo video',
                image: '',
            };
        case 'twitch':
            return {
                status: 'ok',
                kind: 'embed',
                label: 'Twitch',
                image: '',
            };
        case 'image':
            return {
                status: 'ok',
                kind: directKind(info),
                label: directKind(info) === 'gif' ? 'GIF' : 'Image',
                image: info.url,
            };
        case 'video':
            return {
                status: 'ok',
                kind: 'video',
                label: 'Video file',
                image: '',
            };
        default:
            return null;
    }
}

const PostComposer = ({
    mode,
    variant = 'page',
    closeGuardRef,
    dirtyRef,
    initialHtml = '',
    initialMedia = [],
    submitting = false,
    onSubmit,
    onCancel,
}: PostComposerProps) => {
    const { profile, showToast } = useContext(AppContext);

    const [html, setHtml] = useState(initialHtml);
    // The editor writes the same text with its own markup, so edits are told
    // apart by comparing with its version, not only with the stored one.
    const [loadedHtml, setLoadedHtml] = useState(initialHtml);
    const [tiles, setTiles] = useState<ComposerTile[]>(() =>
        tilesFromMedia(initialMedia),
    );
    const [dragging, setDragging] = useState(false);
    const [viewer, setViewer] = useState<{
        items: MediaViewerItem[];
        index: number;
        objectUrls: string[];
    } | null>(null);
    const [linkOpen, setLinkOpen] = useState(false);
    const [linkValue, setLinkValue] = useState('');
    const [linkSelection, setLinkSelection] = useState(false);
    const [linkActive, setLinkActive] = useState(false);
    const editorApi = useRef<any>(null);
    const [linkPreview, setLinkPreview] = useState<UrlPreview | null>(null);
    const [progress, setProgress] = useState(0);
    // The kind stays set while the dialog fades out, so its text does too.
    const [confirm, setConfirm] = useState<ConfirmKind>('discard');
    const [confirmOpen, setConfirmOpen] = useState(false);

    const [focused, setFocused] = useState(false);

    const rootRef = useRef<HTMLDivElement>(null);
    const fileInput = useRef<HTMLInputElement>(null);
    const controller = useRef<AbortController | null>(null);
    const [leaving, setLeaving] = useState<Set<string>>(() => new Set());
    const tilesRef = useRef<ComposerTile[]>(tiles);
    tilesRef.current = tiles;

    const initialSignature = useRef(
        initialMedia.map((item) => item.id || item.url).join('|'),
    );
    const signature = tiles
        .map((tile) => tile.payload?.id || tile.payload?.url || tile.key)
        .join('|');
    const dirty =
        (html.trim() !== initialHtml.trim() &&
            html.trim() !== loadedHtml.trim()) ||
        signature !== initialSignature.current;

    useEffect(() => {
        if (dirtyRef) {
            dirtyRef.current = dirty;
        }
    }, [dirtyRef, dirty]);

    const addFiles = useCallback(
        (incoming: File[]) => {
            let count = tilesRef.current.length;
            let bytes = totalUploadBytes(tilesRef.current);
            const created: ComposerTile[] = [];

            for (const file of incoming) {
                if (count >= MAX_MEDIA_ITEMS) {
                    showToast?.({
                        message: `At most ${MAX_MEDIA_ITEMS} items per post.`,
                        type: 'error',
                    });
                    break;
                }

                const problem = validateMediaFile(file);
                if (problem) {
                    showToast?.({
                        message: `${file.name}: ${problem}`,
                        type: 'error',
                    });
                    continue;
                }

                if (bytes + file.size > MAX_MEDIA_BYTES) {
                    showToast?.({
                        message: `${file.name}: media in one post cannot exceed ${formatBytes(MAX_MEDIA_BYTES)}.`,
                        type: 'error',
                    });
                    continue;
                }

                const kind = mediaKindFromMime(file.type) || 'image';
                created.push({
                    key: nextKey(),
                    status: 'local',
                    kind,
                    size: file.size,
                    file,
                    previewUrl:
                        kind === 'video' ? '' : URL.createObjectURL(file),
                });
                count += 1;
                bytes += file.size;
            }

            if (!created.length) {
                return;
            }

            setTiles((current) => [...current, ...created]);

            created.forEach((tile) => {
                if (tile.kind === 'video' && tile.file) {
                    captureVideoFrame(tile.file).then((frame) => {
                        if (!frame) {
                            return;
                        }
                        setTiles((current) =>
                            current.map((item) =>
                                item.key === tile.key
                                    ? { ...item, previewUrl: frame }
                                    : item,
                            ),
                        );
                    });
                }
            });
        },
        [showToast],
    );

    const removeTile = (key: string) => {
        const tile = tilesRef.current.find((item) => item.key === key);
        if (tile && isBlobUrl(tile.previewUrl)) {
            URL.revokeObjectURL(tile.previewUrl);
        }
        const remove = () =>
            setTiles((current) => current.filter((item) => item.key !== key));

        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
            remove();
            return;
        }

        setLeaving((current) => new Set(current).add(key));
        window.setTimeout(() => {
            remove();
            setLeaving((current) => {
                const next = new Set(current);
                next.delete(key);
                return next;
            });
        }, 340);
    };

    useEffect(() => {
        return () => {
            controller.current?.abort();
            tilesRef.current.forEach((tile) => {
                if (isBlobUrl(tile.previewUrl)) {
                    URL.revokeObjectURL(tile.previewUrl);
                }
            });
        };
    }, []);

    const abortUpload = useCallback(() => {
        controller.current?.abort();
    }, []);

    const showConfirm = useCallback((kind: ConfirmKind) => {
        setConfirm(kind);
        setConfirmOpen(true);
    }, []);

    const closeConfirm = useCallback(() => setConfirmOpen(false), []);

    const keepEditing = useCallback(() => {
        closeConfirm();
        editorApi.current?.focus?.();
    }, [closeConfirm]);

    // The confirmation is a layer above the composer, so the draft (text,
    // files, upload) survives "Keep editing" in the single-slot global modal.
    // Returns true when nothing would be lost and the composer may close.
    const askToClose = useCallback(() => {
        if (submitting) {
            showConfirm('upload');
            return false;
        }
        if (dirty) {
            showConfirm('discard');
            return false;
        }
        return true;
    }, [submitting, dirty, showConfirm]);

    useEffect(() => {
        if (!closeGuardRef) {
            return;
        }
        closeGuardRef.current = askToClose;
        return () => {
            closeGuardRef.current = null;
        };
    }, [closeGuardRef, askToClose]);

    const requestCancel = useCallback(() => {
        if (askToClose()) {
            onCancel();
        }
    }, [askToClose, onCancel]);

    const confirmAction = () => {
        if (confirm === 'upload') {
            abortUpload();
            closeConfirm();
            return;
        }
        closeConfirm();
        onCancel();
    };

    useEffect(() => {
        if (confirm === 'upload' && !submitting) {
            closeConfirm();
        }
    }, [confirm, submitting, closeConfirm]);

    useEffect(() => {
        if (variant !== 'page') {
            return;
        }
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !hasOpenLayers()) {
                requestCancel();
            }
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [variant, requestCancel]);

    useEffect(() => {
        if (!dirty) {
            return;
        }
        const onBeforeUnload = (event: BeforeUnloadEvent) => {
            event.preventDefault();
        };
        window.addEventListener('beforeunload', onBeforeUnload);
        return () => window.removeEventListener('beforeunload', onBeforeUnload);
    }, [dirty]);

    useEffect(() => {
        if (!linkOpen || linkSelection) {
            setLinkPreview(null);
            return;
        }

        const info = classifyLink(linkValue);
        const direct = info ? previewFromInfo(info) : null;
        setLinkPreview(direct);

        if (!info) {
            return;
        }

        let cancelled = false;
        const timer = window.setTimeout(
            async () => {
                const result = await fetchLinkPreview(info.url);
                if (cancelled) {
                    return;
                }
                const data = result?.status === true ? result.data : null;

                if (direct) {
                    if (data?.image && !direct.image) {
                        setLinkPreview({ ...direct, image: data.image });
                    }
                    return;
                }

                const mediaType = asDetectedMedia(data?.media_type);
                if (mediaType) {
                    setLinkPreview({
                        status: 'ok',
                        kind: mediaType,
                        label:
                            mediaType === 'video'
                                ? 'Video file'
                                : mediaType === 'gif'
                                  ? 'GIF'
                                  : 'Image',
                        image: mediaType === 'video' ? '' : data?.image || '',
                    });
                    return;
                }

                setLinkPreview({
                    status: 'text',
                    kind: 'embed',
                    label: '',
                    image: '',
                });
            },
            direct ? 300 : 450,
        );

        if (!direct) {
            setLinkPreview({
                status: 'loading',
                kind: 'embed',
                label: '',
                image: '',
            });
        }

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [linkValue, linkOpen, linkSelection]);

    const closeLink = () => {
        setLinkValue('');
        setLinkPreview(null);
        setLinkOpen(false);
    };

    useLayer(linkOpen, () => {
        closeLink();
        editorApi.current?.focus?.();
    });

    const toggleLink = () => {
        if (linkOpen) {
            closeLink();
            return;
        }
        setLinkSelection(editorApi.current?.capture() ?? false);
        setLinkOpen(true);
    };

    const addMediaTile = (info: LinkInfo, preview: UrlPreview) => {
        if (tilesRef.current.length >= MAX_MEDIA_ITEMS) {
            showToast?.({
                message: `At most ${MAX_MEDIA_ITEMS} items per post.`,
                type: 'error',
            });
            return;
        }

        const tileKey = nextKey();
        setTiles((current) => [
            ...current,
            {
                key: tileKey,
                status: 'embed',
                kind: preview.kind,
                size: 0,
                previewUrl: preview.image,
                payload: { type: 'embed', url: info.url },
            },
        ]);

        if (!preview.image && info.kind === 'twitch') {
            fetchLinkPreview(info.url).then((result: any) => {
                const image = result?.status === true && result.data?.image;
                if (image) {
                    setTiles((current) =>
                        current.map((tile) =>
                            tile.key === tileKey && !tile.previewUrl
                                ? { ...tile, previewUrl: image }
                                : tile,
                        ),
                    );
                }
            });
        }
    };

    const addLink = async () => {
        const info = classifyLink(linkValue);

        if (!info) {
            showToast?.({ message: 'Enter a valid link.', type: 'error' });
            return;
        }

        if (linkSelection) {
            if (editorApi.current?.applyLink(linkHref(linkValue, info))) {
                closeLink();
            }
            return;
        }

        let preview = linkPreview?.status === 'ok' ? linkPreview : null;
        let detected: unknown = preview ? preview.kind : null;

        if (!preview && !previewFromInfo(info)) {
            const result: any = await fetchLinkPreview(info.url);
            const mediaType = asDetectedMedia(
                result?.status === true ? result.data?.media_type : null,
            );
            if (mediaType) {
                detected = mediaType;
                preview = {
                    status: 'ok',
                    kind: mediaType,
                    label: '',
                    image:
                        mediaType === 'video' ? '' : result.data?.image || '',
                };
            }
        }

        const action = decideLinkAction(false, info, detected);

        if (action === 'media') {
            addMediaTile(
                info,
                preview ?? (previewFromInfo(info) as UrlPreview),
            );
        } else {
            editorApi.current?.insertText(linkHref(linkValue, info));
        }

        closeLink();
    };

    const openViewer = (key: string) => {
        const viewable = tilesRef.current.filter(
            (tile) => tile.kind !== 'embed',
        );
        const index = viewable.findIndex((tile) => tile.key === key);

        if (index < 0) {
            return;
        }

        const objectUrls: string[] = [];
        const items = viewable.map((tile): MediaViewerItem => {
            const type = tile.kind as MediaViewerItem['type'];

            if (tile.status === 'existing' && tile.payload) {
                return {
                    type,
                    src: mediaUrl(tile.payload.url),
                    poster: tile.payload.poster
                        ? mediaUrl(tile.payload.poster)
                        : undefined,
                };
            }

            if (type === 'video' && tile.file) {
                const src = URL.createObjectURL(tile.file);
                objectUrls.push(src);
                return { type, src, poster: tile.previewUrl || undefined };
            }

            return { type, src: tile.previewUrl };
        });

        setViewer({ items, index, objectUrls });
    };

    const closeViewer = () => {
        viewer?.objectUrls.forEach((url) => URL.revokeObjectURL(url));
        setViewer(null);
    };

    const total = totalUploadBytes(tiles);
    const overLimit = total > MAX_MEDIA_BYTES;
    const verdict = canPublish(html, tiles);
    const hasText = html.trim() !== '';
    const ready = verdict.ok;

    const inline = variant === 'inline';
    const hasContent = hasText || tiles.length > 0;
    const expanded = focused || hasContent || linkOpen;

    useEffect(() => {
        if (!inline || !focused) {
            return;
        }
        const onPointerDown = (event: PointerEvent) => {
            if (!rootRef.current?.contains(event.target as Node)) {
                setFocused(false);
            }
        };
        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [inline, focused]);

    const inlineHandlers = inline
        ? {
              onFocus: () => setFocused(true),
              onBlur: (event: FocusEvent<HTMLDivElement>) => {
                  const next = event.relatedTarget as Node | null;
                  if (next && !event.currentTarget.contains(next)) {
                      setFocused(false);
                  }
              },
              onKeyDown: (event: ReactKeyboardEvent<HTMLDivElement>) => {
                  if (event.key === 'Escape' && !hasContent && !linkOpen) {
                      (document.activeElement as HTMLElement | null)?.blur();
                      setFocused(false);
                  }
              },
              onClick: () => {
                  if (!expanded) {
                      editorApi.current?.focus?.();
                  }
              },
          }
        : undefined;

    // Folds the inline composer. With nothing typed it folds in place; a draft
    // is confirmed first and then dropped by the owner.
    const cancelInline = () => {
        if (hasContent) {
            requestCancel();
            return;
        }
        closeLink();
        (document.activeElement as HTMLElement | null)?.blur();
        setFocused(false);
    };

    const publish = () => {
        if (!ready || submitting) {
            return;
        }
        const next = new AbortController();
        controller.current = next;
        setProgress(0);
        onSubmit({
            formData: buildPostFormData(html, tiles),
            onProgress: setProgress,
            signal: next.signal,
        });
    };

    const hasFiles = (event: any) =>
        Array.from(event.dataTransfer?.types || []).includes('Files');

    const title = mode === 'create' ? 'New post' : 'Edit post';
    const hint = !verdict.ok && (hasText || tiles.length) ? verdict.reason : '';
    const copy = CONFIRM_COPY[confirm];

    return (
        <div
            ref={rootRef}
            className={`composer composer_${variant}${inline && expanded ? ' composer_expanded' : ''}`}
            {...inlineHandlers}
        >
            <div
                className={`composer_card${dragging ? ' composer_card_dragging' : ''}`}
                onDragEnter={(event) => {
                    if (hasFiles(event) && !submitting) {
                        event.preventDefault();
                        setDragging(true);
                    }
                }}
                onDragOver={(event) => {
                    if (hasFiles(event)) {
                        event.preventDefault();
                    }
                }}
                onDragLeave={(event) => {
                    if (
                        !event.currentTarget.contains(
                            event.relatedTarget as Node | null,
                        )
                    ) {
                        setDragging(false);
                    }
                }}
                onDrop={(event) => {
                    if (!hasFiles(event)) {
                        return;
                    }
                    event.preventDefault();
                    setDragging(false);
                    if (!submitting) {
                        addFiles(Array.from(event.dataTransfer.files));
                    }
                }}
            >
                {variant === 'page' ? (
                    <div className="composer_head">
                        <h1 className="composer_title">{title}</h1>
                        <IconButton label="Close" onClick={requestCancel}>
                            <CrossIcon />
                        </IconButton>
                    </div>
                ) : null}

                <div className="composer_body">
                    {dragging ? (
                        <div className="composer_drop">Drop to add media</div>
                    ) : null}

                    <UserAvatar data={profile} className="composer_avatar" />

                    <div className="composer_main">
                        {inline ? null : (
                            <span className="composer_nick">
                                {profile?.nick_name}
                            </span>
                        )}

                        <TextEditorField
                            variant="compose"
                            placeholder="What's new?"
                            initialHtml={initialHtml}
                            onLoad={setLoadedHtml}
                            disabled={submitting}
                            onChange={(value: string) => setHtml(value)}
                            editorApiRef={editorApi}
                            onLinkActive={setLinkActive}
                            belowEditor={
                                <>
                                    {linkOpen ? (
                                        <div className="composer_link">
                                            <p className="composer_link_title">
                                                {linkSelection
                                                    ? 'Link the selected text'
                                                    : 'Add a link'}
                                            </p>
                                            <div className="composer_link_row">
                                                <input
                                                    autoFocus
                                                    type="text"
                                                    inputMode="url"
                                                    value={linkValue}
                                                    placeholder="Paste a link"
                                                    onChange={(event) =>
                                                        setLinkValue(
                                                            event.target.value,
                                                        )
                                                    }
                                                    onKeyDown={(event) => {
                                                        if (
                                                            event.key ===
                                                            'Enter'
                                                        ) {
                                                            event.preventDefault();
                                                            addLink();
                                                        }
                                                    }}
                                                />
                                                <PrimaryButton
                                                    onClick={addLink}
                                                    disabled={
                                                        !classifyLink(linkValue)
                                                    }
                                                >
                                                    Add
                                                </PrimaryButton>
                                                <ActionButton
                                                    className="composer_link_cancel"
                                                    onClick={() => {
                                                        closeLink();
                                                        editorApi.current?.focus();
                                                    }}
                                                >
                                                    Cancel
                                                </ActionButton>
                                            </div>
                                            {linkSelection ? (
                                                <p className="composer_link_hint">
                                                    The selected text becomes a
                                                    link.
                                                </p>
                                            ) : linkPreview?.status ===
                                              'loading' ? (
                                                <p className="composer_link_hint">
                                                    Checking the link…
                                                </p>
                                            ) : linkPreview?.status === 'ok' ? (
                                                <>
                                                    <div className="composer_link_preview">
                                                        {linkPreview.image ? (
                                                            <img
                                                                src={
                                                                    linkPreview.image
                                                                }
                                                                alt=""
                                                            />
                                                        ) : null}
                                                        <span>
                                                            {linkPreview.label}
                                                        </span>
                                                    </div>
                                                    <p className="composer_link_hint">
                                                        Will be added to the
                                                        carousel
                                                    </p>
                                                </>
                                            ) : linkPreview?.status ===
                                              'text' ? (
                                                <p className="composer_link_hint">
                                                    Will be inserted as a link
                                                </p>
                                            ) : (
                                                <p className="composer_link_hint">
                                                    YouTube, Twitch, photo and
                                                    video links are added to the
                                                    carousel. Other links are
                                                    inserted into your text.
                                                </p>
                                            )}
                                        </div>
                                    ) : null}
                                    {tiles.length ? (
                                        <div className="composer_tiles">
                                            {tiles.map((tile) => (
                                                <MediaTile
                                                    key={tile.key}
                                                    tile={tile}
                                                    uploading={submitting}
                                                    progress={progress}
                                                    disabled={submitting}
                                                    leaving={leaving.has(
                                                        tile.key,
                                                    )}
                                                    onRemove={() =>
                                                        removeTile(tile.key)
                                                    }
                                                    onOpen={
                                                        tile.kind === 'embed'
                                                            ? undefined
                                                            : () =>
                                                                  openViewer(
                                                                      tile.key,
                                                                  )
                                                    }
                                                />
                                            ))}
                                        </div>
                                    ) : null}
                                    {hint ? (
                                        <p className="composer_hint">{hint}</p>
                                    ) : null}
                                </>
                            }
                            toolbarLeading={
                                <>
                                    <Tooltip text="Add photo or video">
                                        <button
                                            type="button"
                                            className="app-transition"
                                            aria-label="Add photo or video"
                                            disabled={
                                                submitting ||
                                                tiles.length >= MAX_MEDIA_ITEMS
                                            }
                                            onClick={() =>
                                                fileInput.current?.click()
                                            }
                                        >
                                            <MediaInsertIcon />
                                        </button>
                                    </Tooltip>
                                    <Tooltip text="Add link">
                                        <button
                                            type="button"
                                            className={`app-transition${linkOpen || linkActive ? ' text_editor_tool_active' : ''}`}
                                            aria-label="Add link"
                                            aria-pressed={
                                                linkOpen || linkActive
                                            }
                                            disabled={submitting}
                                            onMouseDown={(event) =>
                                                event.preventDefault()
                                            }
                                            onClick={toggleLink}
                                        >
                                            <LinkIcon />
                                        </button>
                                    </Tooltip>
                                </>
                            }
                            toolbarTrailing={
                                <div className="composer_actions">
                                    {total >= MAX_MEDIA_BYTES * 0.8 ? (
                                        <span
                                            className={`composer_counter${overLimit ? ' composer_counter_over' : ''}`}
                                        >
                                            {formatBytes(total)} /{' '}
                                            {formatBytes(MAX_MEDIA_BYTES)}
                                        </span>
                                    ) : null}
                                    {inline ? (
                                        <ActionButton
                                            className="composer_cancel"
                                            onClick={cancelInline}
                                        >
                                            Cancel
                                        </ActionButton>
                                    ) : null}
                                    <PrimaryButton
                                        className="composer_publish"
                                        size="md"
                                        onClick={publish}
                                        disabled={!ready}
                                        isLoading={submitting}
                                    >
                                        {mode === 'create' ? 'Publish' : 'Save'}
                                    </PrimaryButton>
                                </div>
                            }
                        />

                        <input
                            ref={fileInput}
                            type="file"
                            accept={MEDIA_ACCEPT}
                            multiple
                            hidden
                            onChange={(event) => {
                                addFiles(Array.from(event.target.files || []));
                                event.target.value = '';
                            }}
                        />
                    </div>
                </div>
            </div>
            <ConfirmDialog
                open={confirmOpen}
                title={copy.title}
                text={copy.subtitle}
                cancelLabel={copy.keep}
                confirmLabel={copy.confirm}
                onCancel={keepEditing}
                onConfirm={confirmAction}
            />
            {viewer ? (
                <MediaViewer
                    items={viewer.items}
                    index={viewer.index}
                    onClose={closeViewer}
                />
            ) : null}
        </div>
    );
};

export default PostComposer;
