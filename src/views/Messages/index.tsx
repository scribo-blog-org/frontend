'use client';

import {
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    memo,
    useMemo,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import { Link, useNavigate, useParams } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import {
    createConversation,
    deleteConversation,
    deleteMessage,
    deleteMessages,
    editMessage,
    getConversation,
    getConversations,
    getGroupInvite,
    getMessages,
    joinGroup,
    markConversationRead,
    reactToMessage,
    sendMessage,
} from '../../api/chat.api';
import { getUsersByIds } from '../../api/users.api';
import { searchUsers } from '../../api/search.api';
import { socketEvents } from '../../sockets/socket.events';
import { socketService } from '../../sockets/socket.service';
import {
    format_message_date_label,
    format_time,
    is_same_calendar_day,
} from '../../utils/format';
import SplitLayout from '../../layouts/SplitLayout';
import { Drawer, EmptyState, ModalFooter, Tabs } from '../../components/Ui';
import Tooltip from '../../components/Ui/Tooltip';
import UserBadge from '../../components/UserBadge';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import IconButton from '../../components/Ui/IconButton';
import {
    loadOnlineStatusForUsers,
    subscribePresenceChanges,
} from '../../sockets/presence';
import {
    loadTyping,
    notifyTyping,
    notifyTypingStop,
} from '../../sockets/typing';
import MessageStatus from '../../components/MessageStatus';
import ActionButton from '../../components/Ui/ActionButton';
import { Banner } from '../../components/Ui/Panel';
import DangerButton from '../../components/Ui/DangerButton';
import Popup from '../../components/Ui/Popup';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import InputField from '../../components/Ui/InputField';
import RichInputField from '../../components/RichInputField';
import MessageContent from '../../components/MessageContent';
import Loading from '../../components/Ui/Loading';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import { messagePreviewText, quotePreviewText } from '../../utils/chatMessage';

import CopyIcon from '../../assets/svg/copy.svg';
import ShareIcon from '../../assets/svg/share.svg';
import ReplyIcon from '../../assets/svg/reply.svg';
import PeoplesIcon from '../../assets/svg/peoples.svg';
import DeleteIcon from '../../assets/svg/delete.svg';
import EditIcon from '../../assets/svg/edit.svg';
import CrossIcon from '../../assets/svg/cross-icon.svg';
import ArrowLeftIcon from '../../assets/svg/arrow-left.svg';
import PlusIcon from '../../assets/svg/plus-icon.svg';
import SendIcon from '../../assets/svg/send.svg';
import ThreeDotsIcon from '../../assets/svg/three-dots.svg';
import InfoIcon from '../../assets/svg/info.svg';
import MessageIcon from '../../assets/svg/message.svg';
import SearchIcon from '../../assets/svg/search.svg';
import LogoutIcon from '../../assets/svg/logout.svg';
import TickIcon from '../../assets/svg/tick.svg';
import TickCircleIcon from '../../assets/svg/tick-circle.svg';
import ChevronDownIcon from '../../assets/svg/chevron-down.svg';
import VerifiedIcon from '../../assets/svg/verified.svg';
import NewMessageIllustration from '../../assets/svg/illustrations/new-message.svg';

import MessageContextMenu from './MessageContextMenu';
import { getMessageActions } from './messageActions';
import {
    CreateGroupForm,
    openGroupShareModal,
    JoinGroupPrompt,
    ModalAvatar,
    TypingDots,
    groupListPatch,
    isGroupChat,
} from './groupChat';
import { canShowPresence, lastSeenLabel, useMinuteTick } from './chatPresence';
import ConversationRow from './conversationRow';
import { NewChatForm } from './newChat';
import { GroupPanel, confirmLeaveGroup, useMediaQuery } from './groupPanel';
import {
    ChatSearchBar,
    messageMatches,
    searchNeedle,
    useSearchHighlights,
} from './chatSearch';
import './Messages.scss';

const LIST_TABS = [
    { key: 'all', title: 'All' },
    { key: 'direct', title: 'Direct' },
    { key: 'groups', title: 'Groups' },
];

const GROUP_PANEL_KEY = 'scribo.messages.groupPanel';
const OLDER_PAGE_SIZE = 100;
// Upper bound of history pages one search step may pull in, so a query with
// no hits in a long chat does not download the whole history.
const SEARCH_MAX_PAGES = 10;

const COMPOSER_LINE_HEIGHT = 20;
const COMPOSER_PAD_Y = 10;
const COMPOSER_MAX_LINES = 5;
const COMPOSER_MAX_HEIGHT =
    COMPOSER_LINE_HEIGHT * COMPOSER_MAX_LINES + COMPOSER_PAD_Y * 2;

const getQuoteContent = (preview: any) => {
    const deleted = Boolean(preview?.deleted || preview?.deleted_at);

    return {
        deleted,
        author: preview?.sender?.nick_name || 'User',
        text: deleted ? 'Message deleted' : quotePreviewText(preview),
    };
};

const resolveReplyQuote = (message: any, messageById: any) => {
    const parentId = message.reply_to || message.reply_preview?._id;
    if (!parentId) {
        return null;
    }

    const parent = messageById.get(String(parentId));
    const source = parent || message.reply_preview;

    if (!source) {
        return null;
    }

    return getQuoteContent(
        parent
            ? {
                  _id: parent._id,
                  text: parent.text,
                  deleted_at: parent.deleted_at,
                  sender: parent.sender,
              }
            : source,
    );
};

const normalizeIncomingMessage = (message: any, userId: any) => ({
    ...message,
    is_own:
        !message.system_event && String(message.sender?._id) === String(userId),
});

const sameMessageContent = (a: any, b: any) => {
    try {
        return JSON.stringify(a) === JSON.stringify(b);
    } catch {
        return false;
    }
};

const mergeMessage = (list: any, message: any) => {
    const index = list.findIndex((item: any) => item._id === message._id);

    if (index === -1) {
        return [...list, message];
    }

    const merged = {
        ...list[index],
        ...message,
        ...(list[index].status === 'read' ? { status: 'read' } : {}),
    };

    // The HTTP reply and the socket echo of a send carry what is already on
    // screen. Keeping the same list (and row) means they cost no re-render.
    if (sameMessageContent(list[index], merged)) {
        return list;
    }

    const next = [...list];
    next[index] = merged;
    return next;
};

const mergeIncomingMessage = (list: any, message: any, profileId: any) => {
    if (String(message.sender?._id) === String(profileId)) {
        const pendingIndex = list.findIndex(
            (item: any) =>
                typeof item._id === 'string' &&
                item._id.startsWith('pending-') &&
                item.status === 'sending' &&
                item.text === message.text &&
                String(item.reply_to || '') === String(message.reply_to || ''),
        );

        if (pendingIndex !== -1) {
            const pending = list[pendingIndex];
            const next = [...list];
            next[pendingIndex] = {
                ...message,
                local_key: pending.local_key || pending._id,
            };

            return mergeMessage(next, message);
        }
    }

    return mergeMessage(list, message);
};

// Consecutive messages from one person form a run: the name sits on the
// first, the avatar on the last (as in Telegram).
const sameRunSender = (a: any, b: any) =>
    Boolean(
        a &&
        b &&
        !a.system_event &&
        !b.system_event &&
        String(a.sender?._id) === String(b.sender?._id),
    );

const groupReactions = (reactions: any[] = [], profileId: any) => {
    const groups: any[] = [];
    for (const reaction of reactions) {
        let group = groups.find((item) => item.emoji === reaction.emoji);
        if (!group) {
            group = { emoji: reaction.emoji, count: 0, mine: false };
            groups.push(group);
        }
        group.count += 1;
        group.mine ||= String(reaction.user_id) === String(profileId);
    }
    return groups;
};

const REACTIONS_MOTION_MS = 280;

// The row of chips grows open when the first reaction lands and folds shut
// when the last one goes; single chips pop in and shrink away. Reactions a
// message already had when it appeared just show, without motion.
const MessageReactions = ({ message, ui, hold = false }: any) => {
    const live = message.deleted_at
        ? []
        : groupReactions(message.reactions, ui.current.profileId);
    // While the context menu's lifted copy covers the bubble (a reaction
    // picked in the menu), keep showing the old reactions: the change plays
    // once the copy has landed back and the bubble is on screen again.
    const heldRef = useRef<any[]>(live);
    if (!hold) {
        heldRef.current = live;
    }
    const groups = hold ? heldRef.current : live;
    const has = groups.length > 0;
    const [present, setPresent] = useState(has);
    const [open, setOpen] = useState(has);
    const [leaving, setLeaving] = useState<Record<string, any>>({});
    const orderRef = useRef<string[]>(groups.map((group: any) => group.emoji));
    const enteredRef = useRef(new Set<string>());
    const prevRef = useRef<any[]>(groups);
    const timersRef = useRef<number[]>([]);

    useEffect(
        () => () => timersRef.current.forEach((id) => clearTimeout(id)),
        [],
    );

    const later = (fn: () => void, ms: number) => {
        timersRef.current.push(window.setTimeout(fn, ms));
    };

    // Keep the list pinned to the bottom while the bubble changes height.
    const followHeight = () => {
        const start = performance.now();
        const tick = (now: number) => {
            ui.current.scrollIfPinned?.();
            if (now - start < REACTIONS_MOTION_MS + 40) {
                requestAnimationFrame(tick);
            }
        };
        requestAnimationFrame(tick);
    };

    const key = groups.map((group: any) => group.emoji).join('|');
    useLayoutEffect(() => {
        const prev = prevRef.current;
        prevRef.current = groups;

        for (const group of groups) {
            if (!orderRef.current.includes(group.emoji)) {
                orderRef.current = [...orderRef.current, group.emoji];
                enteredRef.current.add(group.emoji);
            }
        }

        const gone = prev.filter(
            (old: any) =>
                !groups.some((group: any) => group.emoji === old.emoji),
        );
        if (gone.length) {
            setLeaving((current) => ({
                ...current,
                ...Object.fromEntries(gone.map((old: any) => [old.emoji, old])),
            }));
            later(() => {
                setLeaving((current) => {
                    const next = { ...current };
                    gone.forEach((old: any) => delete next[old.emoji]);
                    return next;
                });
                orderRef.current = orderRef.current.filter(
                    (emoji) =>
                        !gone.some((old: any) => old.emoji === emoji) ||
                        prevRef.current.some(
                            (group: any) => group.emoji === emoji,
                        ),
                );
            }, REACTIONS_MOTION_MS);
        }

        if (has && !open) {
            setPresent(true);
            requestAnimationFrame(() =>
                requestAnimationFrame(() => setOpen(true)),
            );
            followHeight();
        } else if (!has && open) {
            setOpen(false);
            followHeight();
            later(() => {
                if (!prevRef.current.length) {
                    setPresent(false);
                }
            }, REACTIONS_MOTION_MS);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    if (!present) {
        return null;
    }

    const shown = orderRef.current
        .map(
            (emoji) =>
                groups.find((group: any) => group.emoji === emoji) ||
                (leaving[emoji] ? { ...leaving[emoji], leaving: true } : null),
        )
        .filter(Boolean);

    return (
        <div
            className={`messages_reactions_wrap${
                open ? ' messages_reactions_wrap_open' : ''
            }`}
        >
            <div className="messages_reactions">
                {shown.map((group: any) => (
                    <button
                        key={group.emoji}
                        type="button"
                        className={`messages_reaction app-transition${
                            group.mine ? ' messages_reaction_mine' : ''
                        }${
                            enteredRef.current.has(group.emoji)
                                ? ' messages_reaction_enter'
                                : ''
                        }${group.leaving ? ' messages_reaction_leaving' : ''}`}
                        disabled={group.leaving}
                        onClick={(event: any) => {
                            if (ui.current.isSelecting) {
                                return;
                            }
                            event.stopPropagation();
                            ui.current.reactToMessage(message, group.emoji);
                        }}
                    >
                        <span className="messages_reaction_emoji">
                            {group.emoji}
                        </span>
                        {group.count > 1 ? (
                            <span className="messages_reaction_count">
                                {group.count}
                            </span>
                        ) : null}
                    </button>
                ))}
            </div>
        </div>
    );
};

const SENDER_COLORS = [
    '#e36a6a',
    '#6aa6e3',
    '#5cbf8a',
    '#e3a15a',
    '#b07ae0',
    '#e07ab0',
    '#6ec4c4',
];

const senderColor = (id: any) => {
    const value = String(id || '');
    let hash = 0;
    for (let index = 0; index < value.length; index += 1) {
        hash = (hash + value.charCodeAt(index)) % SENDER_COLORS.length;
    }
    return SENDER_COLORS[hash];
};

const sortConversations = (list: any) =>
    [...list].sort((a: any, b: any) => {
        const aTime = a.last_message_at
            ? new Date(a.last_message_at).getTime()
            : 0;
        const bTime = b.last_message_at
            ? new Date(b.last_message_at).getTime()
            : 0;
        return bTime - aTime;
    });

const DAY_CHIP_OPEN_MS = 300;
const DAY_CHIP_CLOSE_MS = 340;

// Opens a day's date chip from zero height, or closes it to zero, on the
// same timing as the message that starts or ends the day. The section's own
// margin absorbs the list gap above it, so nothing snaps when it mounts or
// unmounts.
const animateDayChip = (section: HTMLElement, mode: 'open' | 'close') => {
    const chip = section.querySelector<HTMLElement>('.messages_date_divider');

    if (
        !chip ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return;
    }

    const style = getComputedStyle(chip);
    const shown = {
        height: style.height,
        minHeight: style.minHeight,
        paddingTop: style.paddingTop,
        paddingBottom: style.paddingBottom,
        marginTop: style.marginTop,
        opacity: '1',
    };
    const hidden = {
        height: '0px',
        minHeight: '0px',
        paddingTop: '0px',
        paddingBottom: '0px',
        marginTop: '0px',
        opacity: '0',
    };
    const open = mode === 'open';
    const timing = {
        duration: open ? DAY_CHIP_OPEN_MS : DAY_CHIP_CLOSE_MS,
        easing: 'ease',
        fill: open ? ('none' as const) : ('forwards' as const),
    };

    chip.style.overflow = 'hidden';
    const animation = chip.animate(
        open ? [hidden, shown] : [shown, hidden],
        timing,
    );
    section.animate(
        open
            ? [{ marginTop: '-12px' }, { marginTop: '0px' }]
            : [{ marginTop: '0px' }, { marginTop: '-12px' }],
        timing,
    );

    if (open) {
        animation.onfinish = animation.oncancel = () => {
            chip.style.overflow = '';
        };
    }
};

const buildMessageDayGroups = (list: any) => {
    const groups: any[] = [];
    let current: any = null;

    list.forEach((message: any, index: any) => {
        const previous = list[index - 1];

        if (
            !previous ||
            !is_same_calendar_day(previous.created_at, message.created_at)
        ) {
            // Keyed by the calendar day: a key built from created_at and the
            // list index remounted the day (cutting its animation short) when
            // the server confirmed a pending message or a message was removed.
            current = {
                key: `day-${new Date(message.created_at)
                    .toDateString()
                    .replace(/\s+/g, '-')}`,
                label: format_message_date_label(message.created_at),
                messages: [],
            };
            groups.push(current);
        }

        current.messages.push(message);
    });

    return groups;
};

const upsertConversationInList = (list: any, conversation: any) => {
    const index = list.findIndex((item: any) => item._id === conversation._id);
    let next: any;

    if (index === -1) {
        next = [conversation, ...list];
    } else {
        next = [...list];
        next[index] = { ...next[index], ...conversation };
    }

    return sortConversations(next);
};

const DeleteChatModalActions = ({
    conversationId,
    profile,
    requestCloseModal,
    showToast,
    onDeleted,
    disabled,
}: any) => {
    const [isDeleting, setIsDeleting] = useState<any>(false);

    const handleDelete = async () => {
        if (!conversationId || isDeleting || disabled) {
            return;
        }

        setIsDeleting(true);

        try {
            const result = await deleteConversation(conversationId);

            if (!result?.status) {
                showToast?.({
                    type: 'error',
                    message: result?.message || 'Could not delete the chat',
                });
                return;
            }

            socketEvents.unsubscribeConversation(profile._id, conversationId);
            onDeleted(conversationId);
            showToast?.({
                type: 'success',
                message: 'Chat deleted',
            });
            requestCloseModal();
        } finally {
            setIsDeleting(false);
        }
    };

    return (
        <ModalFooter hint="This cannot be undone">
            <ActionButton
                type="button"
                disabled={isDeleting}
                onClick={requestCloseModal}
            >
                Cancel
            </ActionButton>
            <DangerButton
                type="button"
                isActive
                isLoading={isDeleting}
                disabled={disabled}
                onClick={handleDelete}
            >
                Delete
            </DangerButton>
        </ModalFooter>
    );
};

const getDeleteMessagesModalContent = ({
    count,
    requestCloseModal,
    onConfirm,
}: any) => (
    <div className="messages_delete_modal messages_modal_body">
        <Banner tone="danger">
            {count === 1
                ? 'This message will be deleted for everyone in the chat.'
                : `These ${count} messages will be deleted for everyone in the chat.`}
        </Banner>
        <ModalFooter hint="This cannot be undone">
            <ActionButton type="button" onClick={requestCloseModal}>
                Cancel
            </ActionButton>
            <DangerButton
                type="button"
                isActive
                onClick={() => {
                    requestCloseModal();
                    onConfirm();
                }}
            >
                Delete
            </DangerButton>
        </ModalFooter>
    </div>
);

const JUMP_MOTION_MS = 320;

function JumpToLatestButton({ visible, onClick }: any) {
    const [present, setPresent] = useState(visible);
    const [shown, setShown] = useState(false);

    if (visible && !present) {
        setPresent(true);
    }

    useEffect(() => {
        if (!visible) {
            setShown(false);
            const timeout = window.setTimeout(
                () => setPresent(false),
                JUMP_MOTION_MS,
            );
            return () => window.clearTimeout(timeout);
        }

        const frame = requestAnimationFrame(() => setShown(true));
        return () => cancelAnimationFrame(frame);
    }, [visible]);

    if (!present) {
        return null;
    }

    return (
        <button
            type="button"
            className={`messages_jump${shown ? ' messages_jump_visible' : ''}`}
            onClick={onClick}
            aria-label="Scroll to latest messages"
            tabIndex={shown ? 0 : -1}
        >
            <ChevronDownIcon />
        </button>
    );
}

const getDeleteChatModalContent = ({
    participant,
    conversationId,
    profile,
    requestCloseModal,
    showToast,
    onDeleted,
    disabled,
}: any) => (
    <div className="messages_delete_modal messages_modal_body">
        <Banner tone="danger">
            {participant
                ? `Conversation with ${participant.nick_name || 'user'} and all messages will be deleted permanently.`
                : 'This group and all messages will be deleted permanently.'}
        </Banner>
        <DeleteChatModalActions
            conversationId={conversationId}
            profile={profile}
            requestCloseModal={requestCloseModal}
            showToast={showToast}
            onDeleted={onDeleted}
            disabled={disabled}
        />
    </div>
);

const MessageComposerBody = ({
    draftRef,
    subscribeDraft,
    setDraft,
    composerInputRef,
    conversationId,
    typingConversationRef,
    onKeyDown,
    isChatLoading,
    isSending,
    editingMessage,
    onSend,
}: any) => {
    const draft = useSyncExternalStore(
        subscribeDraft,
        () => draftRef.current,
        () => '',
    );

    useLayoutEffect(() => {
        const field = composerInputRef.current;
        if (!field) {
            return;
        }

        const wasFocused = document.activeElement === field;
        field.style.maxHeight = 'none';
        field.style.minHeight = '0px';
        field.style.height = '0px';
        const contentHeight = field.scrollHeight;
        const lines = Math.min(
            COMPOSER_MAX_LINES,
            Math.max(
                1,
                Math.ceil(
                    (contentHeight - COMPOSER_PAD_Y * 2) /
                        COMPOSER_LINE_HEIGHT -
                        0.15,
                ),
            ),
        );
        field.style.maxHeight = '';
        field.style.minHeight = '';
        field.style.height = `${lines * COMPOSER_LINE_HEIGHT + COMPOSER_PAD_Y * 2}px`;
        field.style.overflowY =
            contentHeight > COMPOSER_MAX_HEIGHT ? 'auto' : 'hidden';
        if (wasFocused && document.activeElement !== field) {
            field.focus({ preventScroll: true });
        }
    }, [draft, composerInputRef, conversationId]);

    return (
        <>
            <RichInputField
                preset="social"
                isMultiline
                multilineRows={1}
                length={FIELD_LIMITS.chatMessage.max}
                className="messages_composer_input"
                inputRef={composerInputRef}
                value={draft}
                onChange={(event: any) => {
                    const value = event.target.value;
                    setDraft(value);
                    if (!conversationId) {
                        return;
                    }
                    if (value.length > 0) {
                        typingConversationRef.current = conversationId;
                        notifyTyping(conversationId);
                        return;
                    }
                    if (typingConversationRef.current === conversationId) {
                        typingConversationRef.current = null;
                    }
                    notifyTypingStop(conversationId);
                }}
                onKeyDown={onKeyDown}
                placeholder="Message"
                blocked={isChatLoading}
            />
            <PrimaryButton
                type="submit"
                className="messages_composer_send"
                aria-label={editingMessage ? 'Save' : 'Send'}
                disabled={!draft.trim() || isChatLoading}
                isLoading={isSending}
                onMouseDown={(event: any) => {
                    event.preventDefault();
                }}
                onTouchStart={(event: any) => {
                    event.preventDefault();
                }}
                onTouchEnd={(event: any) => {
                    event.preventDefault();
                    onSend();
                }}
            >
                {editingMessage ? <TickIcon /> : <SendIcon />}
            </PrimaryButton>
        </>
    );
};

const sameReplyQuote = (a: any, b: any) =>
    a === b ||
    (Boolean(a) &&
        Boolean(b) &&
        a.deleted === b.deleted &&
        a.author === b.author &&
        a.text === b.text);

const MessageItem = memo(
    function MessageItem({
        ui,
        message,
        motionKey,
        groupChat,
        runFirst = true,
        runLast = true,
        leaveHeight,
        isSelected,
        motion,
        isMenuTarget,
        isMenuSource,
        isSearchCurrent,
        replyQuote,
    }: any) {
        const isLeaving = leaveHeight !== undefined;
        const isOwn = message.is_own;
        const isDeleted = Boolean(message.deleted_at);
        const hasEmbeds = !isDeleted && /https?:\/\//.test(message.text || '');
        const replyTargetId = message.reply_to || message.reply_preview?._id;
        const onLayoutChange = useCallback(
            () => ui.current.scrollIfPinned(),
            [ui],
        );

        return (
            <article
                id={`message_${message._id}`}
                data-motion-key={motionKey}
                className={`messages_item app-transition${
                    isOwn ? ' messages_item_own' : ''
                }${isLeaving ? ' messages_item_leaving' : ''}${
                    motion ? ' messages_item_enter' : ''
                }${motion === 'to' ? ' messages_item_enter_open' : ''}${
                    isMenuTarget ? ' messages_item_menu_target' : ''
                }${isMenuSource ? ' messages_item_menu_source' : ''}${
                    isSelected ? ' messages_item_selected' : ''
                }${isSearchCurrent ? ' messages_item_search_current' : ''}`}
                style={
                    isLeaving
                        ? ({
                              '--leave-height': `${leaveHeight}px`,
                          } as React.CSSProperties)
                        : undefined
                }
                onAnimationEnd={(event: any) => {
                    if (
                        event.target !== event.currentTarget ||
                        event.animationName !== 'messages_item_leave'
                    ) {
                        return;
                    }

                    ui.current.finishMessageLeave(message._id);
                }}
                onTransitionEnd={(event: any) => {
                    if (
                        event.target !== event.currentTarget ||
                        event.propertyName !== 'grid-template-rows'
                    ) {
                        return;
                    }

                    ui.current.finishMessageEnter(motionKey);
                }}
                onMouseDown={(event: any) =>
                    ui.current.preventRepeatedClickSelection(event)
                }
                onTouchStart={(event: any) =>
                    ui.current.handleMessageTouchStart(
                        event,
                        ui.current.getActions(message),
                        message,
                    )
                }
                onTouchMove={(event: any) =>
                    ui.current.handleMessageTouchMove(event)
                }
                onTouchEnd={(event: any) =>
                    ui.current.handleMessageTouchEnd(event)
                }
                onTouchCancel={() => ui.current.clearLongPress()}
                onMouseUp={(event: any) => {
                    if (event.detail > 1) {
                        ui.current.handleMessageDoubleClick(event, message);
                    }
                }}
                onClickCapture={(event: any) => {
                    if (!ui.current.suppressMessageClickRef.current) {
                        return;
                    }

                    event.preventDefault();
                    event.stopPropagation();
                }}
                onClick={(event: any) => {
                    const suppressRef = ui.current.suppressMessageClickRef;
                    if (suppressRef.current) {
                        suppressRef.current = false;
                        event.preventDefault();
                        event.stopPropagation();
                        return;
                    }

                    if (!ui.current.isSelecting || event.detail > 1) {
                        return;
                    }

                    ui.current.toggleMessageSelection(message);
                }}
                onDoubleClick={(event: any) =>
                    ui.current.handleMessageDoubleClick(event, message)
                }
                onContextMenu={(event: any) => {
                    if (ui.current.messageMenu) {
                        event.preventDefault();
                        return;
                    }

                    ui.current.openMessageMenu(
                        event,
                        ui.current.getActions(message),
                        message,
                    );
                }}
            >
                <div className="messages_item_motion">
                    {!isDeleted ? (
                        <span
                            className="messages_select_slot"
                            aria-hidden="true"
                        >
                            <span
                                className={`messages_select${
                                    isSelected ? ' messages_select_on' : ''
                                }`}
                            >
                                <TickIcon />
                            </span>
                        </span>
                    ) : null}
                    <div
                        className={`messages_bubble_wrap${
                            groupChat && !isOwn
                                ? ' messages_bubble_wrap_incoming'
                                : ''
                        }`}
                    >
                        {groupChat && !isOwn && !isDeleted ? (
                            runLast ? (
                                <UserBadge
                                    data={message.sender}
                                    avatarOnly
                                    size={32}
                                    className="messages_group_avatar"
                                />
                            ) : (
                                <span
                                    className="messages_group_avatar messages_group_avatar_space"
                                    aria-hidden="true"
                                />
                            )
                        ) : null}
                        <div className="messages_bubble_column">
                            {groupChat && !isOwn && !isDeleted && runFirst ? (
                                <span
                                    className="messages_sender"
                                    style={{
                                        color: senderColor(message.sender?._id),
                                    }}
                                >
                                    {message.sender?.nick_name || 'User'}
                                </span>
                            ) : null}
                            <div className="messages_bubble">
                                {replyQuote ? (
                                    replyQuote.deleted ? (
                                        <div className="messages_quote messages_quote_deleted app-transition">
                                            <span className="messages_quote_author">
                                                {replyQuote.author}
                                            </span>
                                            <span className="messages_quote_text">
                                                {replyQuote.text}
                                            </span>
                                        </div>
                                    ) : (
                                        <button
                                            type="button"
                                            className="messages_quote app-transition"
                                            onClick={() =>
                                                ui.current.handleReplyPreviewClick(
                                                    {
                                                        _id: replyTargetId,
                                                        deleted:
                                                            replyQuote.deleted,
                                                    },
                                                )
                                            }
                                        >
                                            <span className="messages_quote_author">
                                                {replyQuote.author}
                                            </span>
                                            <span className="messages_quote_text">
                                                {replyQuote.text}
                                            </span>
                                        </button>
                                    )
                                ) : null}

                                <div
                                    className={`messages_body${
                                        hasEmbeds
                                            ? ' messages_body_with_post'
                                            : ''
                                    }`}
                                >
                                    <MessageContent
                                        text={message.text}
                                        className="messages_text"
                                        deleted={isDeleted}
                                        onLayoutChange={onLayoutChange}
                                    />

                                    <div className="messages_meta">
                                        <span className="messages_time">
                                            {format_time(message.created_at)}
                                        </span>
                                        {message.edited_at ? (
                                            <span className="messages_edited">
                                                updated
                                            </span>
                                        ) : null}
                                        {isOwn ? (
                                            <MessageStatus
                                                status={message.status}
                                            />
                                        ) : null}
                                    </div>
                                </div>
                                <MessageReactions
                                    message={message}
                                    ui={ui}
                                    hold={isMenuSource}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            </article>
        );
    },
    (prev: any, next: any) =>
        prev.message === next.message &&
        prev.motionKey === next.motionKey &&
        prev.groupChat === next.groupChat &&
        prev.runFirst === next.runFirst &&
        prev.runLast === next.runLast &&
        prev.leaveHeight === next.leaveHeight &&
        prev.isSelected === next.isSelected &&
        prev.motion === next.motion &&
        prev.isMenuTarget === next.isMenuTarget &&
        prev.isMenuSource === next.isMenuSource &&
        prev.isSearchCurrent === next.isSearchCurrent &&
        sameReplyQuote(prev.replyQuote, next.replyQuote),
);

const MessagesPage = () => {
    const { conversationId } = useParams();
    const navigate = useNavigate();
    const { profile, showToast, showModalWindow, requestCloseModal } =
        useContext(AppContext);

    const [conversations, setConversations] = useState<any[]>([]);
    const [isLeavingChat, setIsLeavingChat] = useState<any>(false);
    const leaveTimer = useRef<any>(0);
    const [activeConversation, setActiveConversation] = useState<any>(null);
    const [messages, setMessages] = useState<any[]>([]);
    const draftRef = useRef<string>('');
    const draftListenersRef = useRef(new Set<() => void>());
    const subscribeDraft = useCallback((listener: () => void) => {
        draftListenersRef.current.add(listener);
        return () => {
            draftListenersRef.current.delete(listener);
        };
    }, []);
    // The draft lives outside React state so typing never re-renders the
    // whole chat (message list included); only the composer subscribes.
    const setDraft = useCallback((value: string) => {
        draftRef.current = value;
        draftListenersRef.current.forEach((listener) => listener());
    }, []);
    const [replyTo, setReplyTo] = useState<any>(null);
    const [editingMessage, setEditingMessage] = useState<any>(null);
    const [isListLoading, setIsListLoading] = useState<any>(true);
    const [isChatLoading, setIsChatLoading] = useState<any>(false);
    const [isSending, setIsSending] = useState<any>(false);
    const [startingChatId, setStartingChatId] = useState<any>(null);
    const [messageMenu, setMessageMenu] = useState<any>(null);
    const messageMenuRef = useRef<any>(null);
    messageMenuRef.current = messageMenu;
    // Message whose bubble is hidden behind the lifted copy. It outlives the
    // menu by the copy's glide back, so the original reappears only once the
    // copy has landed on it.
    const [menuSourceId, setMenuSourceId] = useState<string | null>(null);

    useLayoutEffect(() => {
        if (messageMenu?.anchor) {
            setMenuSourceId(String(messageMenu.messageId));
            return;
        }

        // Closed by Delete: the copy drops at once and the original shows
        // right away, so it leaves together with its day chip.
        setMenuSourceId((current) =>
            current && leavingIdsRef.current.has(current) ? null : current,
        );
        const timer = window.setTimeout(() => setMenuSourceId(null), 280);
        return () => window.clearTimeout(timer);
    }, [messageMenu]);
    const [onlineByUserId, setOnlineByUserId] = useState<any>({});
    const [activityAtByUserId, setActivityAtByUserId] = useState<any>({});
    const [typingByConversationId, setTypingByConversationId] = useState<any>(
        {},
    );
    const [fetchedNickByUserId, setFetchedNickByUserId] = useState<any>({});
    const [conversationFilter, setConversationFilter] = useState('');
    const [foundPeople, setFoundPeople] = useState<any>({
        needle: '',
        users: [],
    });
    const [chatReloadKey, setChatReloadKey] = useState(0);
    const [leavingHeights, setLeavingHeights] = useState<any>({});
    const [isAwayFromBottom, setIsAwayFromBottom] = useState(false);
    const [selectionIds, setSelectionIds] = useState<any>(null);
    const [isDeletingSelection, setIsDeletingSelection] = useState(false);
    const [messageMotion, setMessageMotion] = useState<
        Record<string, 'from' | 'to'>
    >({});
    const [listTab, setListTab] = useState('all');
    const [hasOlder, setHasOlder] = useState(false);
    const hasOlderRef = useRef(false);
    const updateHasOlder = useCallback((value: boolean) => {
        hasOlderRef.current = value;
        setHasOlder(value);
    }, []);
    const olderLoadRef = useRef<Promise<any[]> | null>(null);
    const oldestCursorRef = useRef<string | null>(null);
    const prependAnchorRef = useRef<any>(null);
    const [prependTick, setPrependTick] = useState(0);
    const [searchOpen, setSearchOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchCurrentId, setSearchCurrentId] = useState<string | null>(null);
    const [isSearchingOlder, setIsSearchingOlder] = useState(false);
    const searchTokenRef = useRef(0);
    const [groupPanelPreferred, setGroupPanelPreferred] = useState(true);
    const [groupDrawerOpen, setGroupDrawerOpen] = useState(false);
    const isWide = useMediaQuery('(min-width: 1360px)');
    useMinuteTick();

    const conversationIdRef = useRef(conversationId);
    const listRef = useRef<any>(null);
    const composerDockRef = useRef<any>(null);
    const composerInputRef = useRef<any>(null);
    const stickToBottomRef = useRef(true);
    const jumpingToBottomRef = useRef(false);
    const jumpScrollEndRef = useRef<any>(null);
    const ignoreScrollRef = useRef(false);
    const settlingScrollRef = useRef(true);
    const userScrollingRef = useRef(false);
    const userBrokeHoldRef = useRef(false);
    const touchingListRef = useRef(false);
    const userGestureRef = useRef(false);
    const userMovedListRef = useRef(false);
    const pendingBottomScrollRef = useRef(false);
    const gestureStartTopRef = useRef(0);
    const gestureEndTimerRef = useRef<any>(null);
    const messagesConversationIdRef = useRef<any>(null);
    const seenConversationIdRef = useRef<any>(conversationId);
    const leavingIdsRef = useRef<any>(new Set());
    const deletedMessageIdsRef = useRef<any>(new Set());
    const settledMessageIdsRef = useRef<any>(null);
    const smoothEnterScrollRef = useRef(false);
    const beginMessageLeaveRef = useRef<any>(() => {});
    const lastReplyGestureRef = useRef(0);
    const sendLockRef = useRef(false);
    const sendChainRef = useRef<Promise<any>>(Promise.resolve());
    const typingConversationRef = useRef<any>(null);
    const openJoinPromptRef = useRef<any>(() => {});
    const longPressRef = useRef<any>(null);
    const suppressMessageClickRef = useRef(false);
    const messageUiRef = useRef<any>(null);
    const enterFollowRef = useRef(false);
    const pendingScrollAnchorRef = useRef<any>(null);
    const restoringScrollRef = useRef(false);

    const captureListAnchor = useCallback(() => {
        const el = listRef.current;
        if (!el) {
            return;
        }

        userBrokeHoldRef.current = false;

        const listTop = el.getBoundingClientRect().top;
        let anchor = null;

        for (const node of el.querySelectorAll('article[id^="message_"]')) {
            const rect = node.getBoundingClientRect();
            if (rect.bottom > listTop + 1) {
                anchor = {
                    id: node.id,
                    offset: rect.top - listTop,
                };
                break;
            }
        }

        pendingScrollAnchorRef.current = {
            stick: stickToBottomRef.current,
            scrollTop: el.scrollTop,
            anchor,
        };
    }, []);

    const forceBottomUntilRef = useRef(0);
    // While a new message slides in, the transformed sections extend the
    // list's scrollable overflow, so scrolling to scrollHeight would overshoot
    // and make the slide jump. The list is already at the bottom then.
    const enterSlideUntilRef = useRef(0);
    const slideOverflowTimerRef = useRef<any>(undefined);

    const scrollMessagesToBottom = useCallback(() => {
        const el = listRef.current;
        if (
            !el ||
            jumpingToBottomRef.current ||
            Date.now() < enterSlideUntilRef.current
        ) {
            return;
        }

        const forcing = Date.now() < forceBottomUntilRef.current;

        if (userGestureRef.current && !forcing) {
            if (!userMovedListRef.current) {
                pendingBottomScrollRef.current = true;
            }
            return;
        }

        pendingBottomScrollRef.current = false;
        ignoreScrollRef.current = true;
        el.scrollTop = el.scrollHeight;
        ignoreScrollRef.current = false;
    }, []);

    const pinMessagesToBottom = useCallback(() => {
        stickToBottomRef.current = true;
        userGestureRef.current = false;
        userMovedListRef.current = false;
        userScrollingRef.current = false;
        pendingBottomScrollRef.current = false;
        forceBottomUntilRef.current = Date.now() + 500;
        scrollMessagesToBottom();
        requestAnimationFrame(() => {
            scrollMessagesToBottom();
            requestAnimationFrame(scrollMessagesToBottom);
        });
        window.setTimeout(scrollMessagesToBottom, 50);
        window.setTimeout(scrollMessagesToBottom, 180);
        window.setTimeout(scrollMessagesToBottom, 400);
    }, [scrollMessagesToBottom]);

    const scrollIfPinned = useCallback(() => {
        if (!stickToBottomRef.current) {
            return;
        }

        requestAnimationFrame(() => {
            scrollMessagesToBottom();
            requestAnimationFrame(scrollMessagesToBottom);
        });
    }, [scrollMessagesToBottom]);

    useLayoutEffect(() => {
        const dock = composerDockRef.current;
        const chat = dock?.parentElement;

        if (!dock || !chat) {
            return;
        }

        const applySpace = () => {
            const marginBottom =
                parseFloat(getComputedStyle(dock).marginBottom) || 0;
            const space = Math.ceil(
                dock.getBoundingClientRect().height + marginBottom,
            );
            chat.style.setProperty('--messages-composer-space', `${space}px`);

            if (stickToBottomRef.current && !userGestureRef.current) {
                scrollMessagesToBottom();
            }
        };

        applySpace();

        const observer = new ResizeObserver(applySpace);
        observer.observe(dock);

        return () => {
            observer.disconnect();
            chat.style.removeProperty('--messages-composer-space');
        };
    }, [conversationId, scrollMessagesToBottom]);

    const clearJumpScrollEnd = () => {
        const el = listRef.current;
        if (el && jumpScrollEndRef.current) {
            el.removeEventListener('scrollend', jumpScrollEndRef.current);
        }
        jumpScrollEndRef.current = null;
    };

    const finishUserGesture = () => {
        window.clearTimeout(gestureEndTimerRef.current);
        gestureEndTimerRef.current = null;
        const moved = userMovedListRef.current;
        userGestureRef.current = false;
        userScrollingRef.current = false;
        userMovedListRef.current = false;

        const el = listRef.current;
        if (!el) {
            pendingBottomScrollRef.current = false;
            return;
        }

        if (!moved && pendingBottomScrollRef.current) {
            pendingBottomScrollRef.current = false;
            stickToBottomRef.current = true;
            scrollMessagesToBottom();
            setIsAwayFromBottom(false);
            return;
        }

        pendingBottomScrollRef.current = false;
        const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
        const atBottom = distance <= 2;
        stickToBottomRef.current = atBottom;
        setIsAwayFromBottom(distance >= 80);
    };

    const armGestureEnd = () => {
        window.clearTimeout(gestureEndTimerRef.current);
        gestureEndTimerRef.current = window.setTimeout(finishUserGesture, 160);
    };

    const beginUserGesture = () => {
        const el = listRef.current;
        window.clearTimeout(gestureEndTimerRef.current);
        userGestureRef.current = true;
        userScrollingRef.current = true;
        userBrokeHoldRef.current = true;
        settlingScrollRef.current = false;
        if (el) {
            gestureStartTopRef.current = el.scrollTop;
        }
    };

    const handleListScroll = () => {
        if (
            restoringScrollRef.current ||
            ignoreScrollRef.current ||
            isChatLoading ||
            messagesConversationIdRef.current !== conversationId
        ) {
            return;
        }

        const el = listRef.current;
        if (!el) {
            return;
        }

        if (Date.now() < forceBottomUntilRef.current) {
            stickToBottomRef.current = true;
            if (el.scrollHeight - el.scrollTop - el.clientHeight > 1) {
                scrollMessagesToBottom();
            }
            setIsAwayFromBottom(false);
            return;
        }

        const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
        const away = distance >= 80;
        const fromUser = userGestureRef.current || userScrollingRef.current;
        userScrollingRef.current = false;

        if (fromUser) {
            settlingScrollRef.current = false;
            if (el.scrollTop < gestureStartTopRef.current - 8) {
                stickToBottomRef.current = false;
                userMovedListRef.current = true;
                pendingBottomScrollRef.current = false;
            }
            if (distance <= 2) {
                stickToBottomRef.current = true;
                userMovedListRef.current = false;
                gestureStartTopRef.current = el.scrollTop;
            }
            if (jumpingToBottomRef.current) {
                jumpingToBottomRef.current = false;
                clearJumpScrollEnd();
            }
            setIsAwayFromBottom((current: any) =>
                current === away ? current : away,
            );
            if (!touchingListRef.current) {
                armGestureEnd();
            }
            return;
        }

        if (settlingScrollRef.current) {
            return;
        }

        if (jumpingToBottomRef.current) {
            if (fromUser) {
                jumpingToBottomRef.current = false;
                clearJumpScrollEnd();
                stickToBottomRef.current = !away;
                setIsAwayFromBottom((current: any) =>
                    current === away ? current : away,
                );
                return;
            }

            if (distance <= 1) {
                jumpingToBottomRef.current = false;
                stickToBottomRef.current = true;
            }

            setIsAwayFromBottom((current: any) => (current ? false : current));
            return;
        }

        if (stickToBottomRef.current && !fromUser) {
            if (away) {
                scrollMessagesToBottom();
            }
            setIsAwayFromBottom(false);
            return;
        }

        stickToBottomRef.current = !away;
        setIsAwayFromBottom((current: any) =>
            current === away ? current : away,
        );
    };

    const jumpToBottom = () => {
        const el = listRef.current;
        clearJumpScrollEnd();
        jumpingToBottomRef.current = true;
        stickToBottomRef.current = true;
        setIsAwayFromBottom(false);

        if (!el) {
            jumpingToBottomRef.current = false;
            return;
        }

        const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
        const reduceMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        if (distance <= 1 || reduceMotion) {
            jumpingToBottomRef.current = false;
            scrollMessagesToBottom();
            return;
        }

        let passes = 0;
        const onScrollEnd = () => {
            const node = listRef.current;
            if (!node || !jumpingToBottomRef.current) {
                clearJumpScrollEnd();
                return;
            }

            const left = node.scrollHeight - node.scrollTop - node.clientHeight;
            if (left > 1 && passes < 4) {
                passes += 1;
                node.scrollTo({ top: node.scrollHeight, behavior: 'smooth' });
                return;
            }

            jumpingToBottomRef.current = false;
            stickToBottomRef.current = true;
            clearJumpScrollEnd();

            if (left > 1) {
                ignoreScrollRef.current = true;
                node.scrollTop = node.scrollHeight;
                ignoreScrollRef.current = false;
            }
        };

        jumpScrollEndRef.current = onScrollEnd;
        el.addEventListener('scrollend', onScrollEnd);
        el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
    };

    const upsertMessage = useCallback(
        (message: any) => {
            if (!profile) {
                return;
            }

            const normalized = normalizeIncomingMessage(message, profile._id);
            setMessages((current: any) => {
                if (deletedMessageIdsRef.current.has(String(normalized._id))) {
                    return current.filter(
                        (item: any) =>
                            String(item._id) !== String(normalized._id),
                    );
                }

                return mergeMessage(current, normalized);
            });
        },
        [profile],
    );

    const clearConversationUnread = useCallback((id: any) => {
        setConversations((current: any) =>
            current.map((item: any) =>
                item._id === id ? { ...item, unread: 0 } : item,
            ),
        );
    }, []);

    const removeConversationFromState = useCallback(
        (id: any) => {
            setConversations((current: any) =>
                current.filter((item: any) => item._id !== id),
            );

            if (String(conversationId) === String(id)) {
                setActiveConversation(null);
                setMessages([]);
                setDraft('');
                setReplyTo(null);
                setEditingMessage(null);
                navigate('/messages');
            }
        },
        [conversationId, navigate],
    );

    const markChatAsRead = useCallback(
        async (id: any) => {
            const result = await markConversationRead(id);
            if (result?.status) {
                clearConversationUnread(id);
            }
            return result;
        },
        [clearConversationUnread],
    );

    const loadConversations = useCallback(
        async (silent: any = false) => {
            if (!silent) {
                setIsListLoading(true);
            }

            const result = await getConversations();
            if (result?.status) {
                setConversations(result.data || []);
            } else if (!silent) {
                showToast?.({
                    type: 'error',
                    message: result?.message || 'Could not load conversations',
                });
            }

            if (!silent) {
                setIsListLoading(false);
            }
        },
        [showToast],
    );

    useEffect(() => {
        if (!profile?._id) {
            return;
        }

        loadConversations();
    }, [profile?._id, loadConversations]);

    useEffect(() => {
        if (!profile?._id) {
            return;
        }

        conversationIdRef.current = conversationId;

        const unsubscribe = socketService.on(
            'chat:conversation',
            (conversation: any) => {
                setConversations((current: any) =>
                    upsertConversationInList(current, conversation),
                );
                if (
                    isGroupChat(conversation) &&
                    String(conversation._id) ===
                        String(conversationIdRef.current)
                ) {
                    void getConversation(conversation._id).then(
                        (result: any) => {
                            if (
                                result?.status &&
                                result.data?.kind === 'group'
                            ) {
                                setActiveConversation(result.data);
                            }
                        },
                    );
                }
            },
        );

        return unsubscribe;
    }, [profile?._id, conversationId]);

    useEffect(() => {
        if (!profile) {
            return;
        }

        const unsubscribe = socketService.on(
            'chat:conversation-deleted',
            (deletedConversationId: any) => {
                if (profile?._id && deletedConversationId) {
                    socketEvents.unsubscribeConversation(
                        profile._id,
                        deletedConversationId,
                    );
                }

                removeConversationFromState(deletedConversationId);
            },
        );

        return unsubscribe;
    }, [profile, removeConversationFromState]);

    useEffect(() => {
        if (!profile?._id) {
            return;
        }

        let cancelled = false;
        const timers: Record<string, number> = {};

        const clearTyping = (conversationId: string, userId: string) => {
            const timerKey = `${conversationId}:${userId}`;
            if (timers[timerKey]) {
                clearTimeout(timers[timerKey]);
                delete timers[timerKey];
            }
            setTypingByConversationId((current: any) => {
                const users = current[conversationId];
                if (!users?.[userId]) {
                    return current;
                }
                const nextUsers = { ...users };
                delete nextUsers[userId];
                const next = { ...current };
                if (Object.keys(nextUsers).length) {
                    next[conversationId] = nextUsers;
                } else {
                    delete next[conversationId];
                }
                return next;
            });
        };

        const showTyping = (conversationId: string, userId: string) => {
            const timerKey = `${conversationId}:${userId}`;
            if (timers[timerKey]) {
                clearTimeout(timers[timerKey]);
            }
            setTypingByConversationId((current: any) => {
                const users = current[conversationId] || {};
                if (users[userId]) {
                    return current;
                }
                return {
                    ...current,
                    [conversationId]: { ...users, [userId]: true },
                };
            });
            timers[timerKey] = window.setTimeout(() => {
                delete timers[timerKey];
                clearTyping(conversationId, userId);
            }, 2500);
        };

        const applyTyping = (payload: any) => {
            if (cancelled || !payload?.conversation_id || !payload?.user_id) {
                return;
            }
            if (String(payload.user_id) === String(profile._id)) {
                return;
            }
            const id = String(payload.conversation_id);
            const userId = String(payload.user_id);
            if (payload.typing === false) {
                clearTyping(id, userId);
                return;
            }
            showTyping(id, userId);
        };

        const unsubscribe = socketService.on('chat:typing', applyTyping);
        void loadTyping().then((items: any) => {
            if (cancelled || !Array.isArray(items)) {
                return;
            }
            items.forEach((item: any) =>
                applyTyping({ ...item, typing: true }),
            );
        });

        return () => {
            cancelled = true;
            unsubscribe();
            Object.values(timers).forEach((timer) => clearTimeout(timer));
        };
    }, [profile?._id]);

    useEffect(() => {
        return () => {
            const id = typingConversationRef.current;
            if (!id) {
                return;
            }
            typingConversationRef.current = null;
            notifyTypingStop(id);
        };
    }, [conversationId]);

    useEffect(() => {
        if (!conversationId || !profile) {
            setActiveConversation(null);
            setMessages([]);
            setDraft('');
            setReplyTo(null);
            setEditingMessage(null);
            return;
        }

        let cancelled = false;

        const loadChat = async () => {
            setIsChatLoading(true);
            setDraft('');
            setReplyTo(null);
            setEditingMessage(null);

            const [conversationResult, messagesResult] = await Promise.all([
                getConversation(conversationId),
                getMessages(conversationId),
            ]);

            if (cancelled) {
                return;
            }

            if (!conversationResult?.status) {
                const inviteResult = await getGroupInvite(conversationId);

                if (cancelled) {
                    return;
                }

                setIsChatLoading(false);

                if (inviteResult?.status && inviteResult.data) {
                    openJoinPromptRef.current(inviteResult.data);
                    return;
                }

                showToast?.({
                    type: 'error',
                    message:
                        conversationResult?.message || 'Conversation not found',
                });
                navigate('/messages');
                return;
            }

            stickToBottomRef.current = true;
            setIsAwayFromBottom(false);
            leavingIdsRef.current = new Set();
            setLeavingHeights({});
            setActiveConversation(conversationResult.data);
            setMessages(
                (messagesResult?.data?.items || []).filter(
                    (item: any) => !item.deleted_at,
                ),
            );
            updateHasOlder(Boolean(messagesResult?.data?.has_more));
            clearConversationUnread(conversationId);
            await markChatAsRead(conversationId);
            if (cancelled) {
                return;
            }
            messagesConversationIdRef.current = conversationId;
            setIsChatLoading(false);
        };

        loadChat();

        socketEvents.subscribeConversation(profile._id, conversationId, {
            onMessage: (message: any) => {
                if (
                    message.deleted_at ||
                    deletedMessageIdsRef.current.has(String(message._id))
                ) {
                    beginMessageLeaveRef.current(message._id);
                    setReplyTo((current: any) => {
                        if (
                            !current ||
                            String(current._id) !== String(message._id)
                        ) {
                            return current;
                        }

                        return null;
                    });
                    return;
                }

                const normalized = normalizeIncomingMessage(
                    message,
                    profile._id,
                );
                setMessages((current: any) => {
                    if (
                        deletedMessageIdsRef.current.has(String(normalized._id))
                    ) {
                        return current.filter(
                            (item: any) =>
                                String(item._id) !== String(normalized._id),
                        );
                    }

                    const pending = current.find(
                        (item: any) =>
                            typeof item._id === 'string' &&
                            item._id.startsWith('pending-') &&
                            item.text === normalized.text,
                    );
                    if (pending) {
                        settledMessageIdsRef.current?.add(
                            String(normalized._id),
                        );
                        settledMessageIdsRef.current?.add(
                            String(pending.local_key || pending._id),
                        );
                    }

                    return mergeIncomingMessage(
                        current,
                        normalized,
                        profile._id,
                    );
                });

                setReplyTo((current: any) => {
                    if (
                        !current ||
                        String(current._id) !== String(message._id)
                    ) {
                        return current;
                    }

                    if (message.deleted_at) {
                        return null;
                    }

                    return {
                        ...current,
                        text: message.text,
                        edited_at: message.edited_at || null,
                    };
                });

                if (
                    !message.deleted_at &&
                    String(message.sender?._id) !== String(profile._id)
                ) {
                    markChatAsRead(conversationId);
                }
            },
            onReactions: (payload: any) => {
                setMessages((current: any) =>
                    current.map((item: any) =>
                        String(item._id) === String(payload.message_id)
                            ? { ...item, reactions: payload.reactions || [] }
                            : item,
                    ),
                );
            },
            onMessagesDeleted: (ids: any) => {
                ids.forEach((id: any) => beginMessageLeaveRef.current(id));
            },
            onRead: (payload: any) => {
                if (
                    !payload?.user_id ||
                    String(payload.user_id) === String(profile._id)
                ) {
                    return;
                }

                setMessages((current: any) =>
                    current.map((item: any) =>
                        item.is_own ? { ...item, status: 'read' } : item,
                    ),
                );
            },
        });

        return () => {
            cancelled = true;
            socketEvents.unsubscribeConversation(profile._id, conversationId);
        };
    }, [
        conversationId,
        profile,
        navigate,
        showToast,
        markChatAsRead,
        clearConversationUnread,
        chatReloadKey,
        updateHasOlder,
    ]);

    if (seenConversationIdRef.current !== conversationId) {
        seenConversationIdRef.current = conversationId;
        stickToBottomRef.current = true;
        settlingScrollRef.current = true;
        if (isAwayFromBottom) {
            setIsAwayFromBottom(false);
        }
    }

    useEffect(() => {
        const previous = history.scrollRestoration;
        history.scrollRestoration = 'manual';
        return () => {
            history.scrollRestoration = previous;
        };
    }, []);

    useEffect(() => {
        const el = listRef.current;
        if (!el) {
            return;
        }

        const markUserScroll = (event: WheelEvent) => {
            forceBottomUntilRef.current = 0;
            if (!userGestureRef.current) {
                beginUserGesture();
            }
            if (event.deltaY < 0) {
                stickToBottomRef.current = false;
                settlingScrollRef.current = false;
                userMovedListRef.current = true;
                pendingBottomScrollRef.current = false;
            }
            armGestureEnd();
        };
        const markTouchStart = () => {
            forceBottomUntilRef.current = 0;
            touchingListRef.current = true;
            beginUserGesture();
        };
        const markTouchEnd = () => {
            touchingListRef.current = false;
            armGestureEnd();
        };
        const markScrollbar = (event: PointerEvent) => {
            if (event.pointerType === 'touch') {
                return;
            }
            if (event.target === el) {
                beginUserGesture();
            }
        };
        const markPointerUp = (event: PointerEvent) => {
            if (event.pointerType === 'touch') {
                return;
            }
            if (userGestureRef.current) {
                armGestureEnd();
            }
        };
        const markKeyScroll = (event: KeyboardEvent) => {
            if (
                event.key === 'ArrowUp' ||
                event.key === 'ArrowDown' ||
                event.key === 'PageUp' ||
                event.key === 'PageDown' ||
                event.key === 'Home' ||
                event.key === 'End' ||
                event.key === ' '
            ) {
                userScrollingRef.current = true;
                userBrokeHoldRef.current = true;
            }
        };

        el.addEventListener('wheel', markUserScroll, { passive: true });
        el.addEventListener('touchstart', markTouchStart, { passive: true });
        el.addEventListener('touchend', markTouchEnd, { passive: true });
        el.addEventListener('touchcancel', markTouchEnd, { passive: true });
        el.addEventListener('pointerdown', markScrollbar);
        el.addEventListener('keydown', markKeyScroll);
        window.addEventListener('pointerup', markPointerUp);
        window.addEventListener('pointercancel', markPointerUp);

        return () => {
            el.removeEventListener('wheel', markUserScroll);
            el.removeEventListener('touchstart', markTouchStart);
            el.removeEventListener('touchend', markTouchEnd);
            el.removeEventListener('touchcancel', markTouchEnd);
            el.removeEventListener('pointerdown', markScrollbar);
            el.removeEventListener('keydown', markKeyScroll);
            window.removeEventListener('pointerup', markPointerUp);
            window.removeEventListener('pointercancel', markPointerUp);
            window.clearTimeout(gestureEndTimerRef.current);
        };
    }, [conversationId, isChatLoading]);

    useEffect(() => {
        stickToBottomRef.current = true;
        jumpingToBottomRef.current = false;
        clearJumpScrollEnd();
        setMessageMenu(null);
        setSelectionIds(null);
        settledMessageIdsRef.current = null;
        deletedMessageIdsRef.current = new Set();
        setMessageMotion({});
        updateHasOlder(false);
        oldestCursorRef.current = null;
        olderLoadRef.current = null;
        searchTokenRef.current += 1;
        setSearchOpen(false);
        setSearchQuery('');
        setSearchCurrentId(null);
        setIsSearchingOlder(false);
        setGroupDrawerOpen(false);
    }, [conversationId, updateHasOlder]);

    useEffect(() => {
        const stored = window.localStorage.getItem(GROUP_PANEL_KEY);
        if (stored !== null) {
            setGroupPanelPreferred(stored === '1');
        }
    }, []);

    // Older history is fetched on demand (search). Each page is put above the
    // current rows without the "new message" entrance, and the rows on screen
    // keep their place.
    const loadOlderMessages = useCallback(async () => {
        if (olderLoadRef.current) {
            return olderLoadRef.current;
        }

        const id = conversationId;
        const before =
            oldestCursorRef.current ||
            messages.find(
                (item: any) => !String(item._id).startsWith('pending-'),
            )?._id;

        if (!id || !before || !hasOlderRef.current) {
            return [];
        }

        const request = (async () => {
            const result = await getMessages(id, {
                before,
                limit: OLDER_PAGE_SIZE,
            });

            if (String(conversationIdRef.current) !== String(id)) {
                return [];
            }

            if (!result?.status) {
                showToast?.({
                    type: 'error',
                    message: result?.message || 'Could not load older messages',
                });
                return [];
            }

            const items = result.data?.items || [];
            const older = items.filter((item: any) => !item.deleted_at);
            if (items.length) {
                oldestCursorRef.current = String(items[0]._id);
            }
            updateHasOlder(Boolean(result.data?.has_more));

            if (!older.length) {
                return [];
            }

            older.forEach((item: any) =>
                settledMessageIdsRef.current?.add(
                    String(item.local_key || item._id),
                ),
            );

            const el: HTMLElement | null = listRef.current;
            if (el) {
                const listTop = el.getBoundingClientRect().top;
                const first = Array.from(
                    el.querySelectorAll<HTMLElement>('article[id^="message_"]'),
                ).find(
                    (node) => node.getBoundingClientRect().bottom > listTop + 1,
                );
                prependAnchorRef.current = first
                    ? {
                          id: first.id,
                          offset: first.getBoundingClientRect().top - listTop,
                      }
                    : null;
            }

            setMessages((current: any) => {
                const known = new Set(
                    current.map((item: any) => String(item._id)),
                );
                const fresh = older.filter(
                    (item: any) => !known.has(String(item._id)),
                );
                return fresh.length ? [...fresh, ...current] : current;
            });
            setPrependTick((tick) => tick + 1);

            return older;
        })();

        olderLoadRef.current = request;
        try {
            return await request;
        } finally {
            olderLoadRef.current = null;
        }
    }, [conversationId, messages, showToast, updateHasOlder]);

    useLayoutEffect(() => {
        const anchor = prependAnchorRef.current;
        prependAnchorRef.current = null;
        const el = listRef.current;

        if (!anchor || !el) {
            return;
        }

        const node = document.getElementById(anchor.id);
        if (!node) {
            return;
        }

        const delta =
            node.getBoundingClientRect().top -
            el.getBoundingClientRect().top -
            anchor.offset;
        ignoreScrollRef.current = true;
        el.scrollTop += delta;
        ignoreScrollRef.current = false;
        stickToBottomRef.current =
            el.scrollHeight - el.scrollTop - el.clientHeight <= 2;
    }, [prependTick]);

    useLayoutEffect(() => {
        if (
            isChatLoading ||
            messagesConversationIdRef.current !== conversationId
        ) {
            return;
        }

        const motionKeyOf = (message: any) =>
            String(message.local_key || message._id);
        const keys = messages.map(motionKeyOf);

        if (!settledMessageIdsRef.current) {
            settledMessageIdsRef.current = new Set(keys);
            return;
        }

        const fresh = keys.filter(
            (id: any) => !settledMessageIdsRef.current.has(id),
        );

        if (!fresh.length) {
            return;
        }

        fresh.forEach((id: any) => settledMessageIdsRef.current.add(id));

        const reduceMotion = window.matchMedia(
            '(prefers-reduced-motion: reduce)',
        ).matches;

        if (reduceMotion) {
            return;
        }

        const freshSet = new Set(fresh);
        const openedDays = new Set<HTMLElement>();

        // Pinned to the bottom: the new rows take their final height at once
        // and the list slides up with a transform. Animating the row height
        // instead re-lays-out the whole list on every frame.
        const list = listRef.current as HTMLElement | null;
        if (
            list &&
            stickToBottomRef.current &&
            !userGestureRef.current &&
            typeof list.animate === 'function'
        ) {
            const rows = Array.from(
                list.querySelectorAll<HTMLElement>(
                    '.messages_item, .messages_system',
                ),
            );
            const firstIndex = rows.findIndex((row) =>
                freshSet.has(row.dataset.motionKey as string),
            );
            const articles = rows.filter((row) =>
                freshSet.has(row.dataset.motionKey as string),
            );
            const previous = firstIndex > 0 ? rows[firstIndex - 1] : null;
            // A message that starts a new day brings its date chip along: the
            // whole new section is revealed top-down while it slides in, the
            // reverse of how a day closes on delete.
            const newDaySections = new Set<HTMLElement>();
            articles.forEach((row) => {
                const section = row.closest<HTMLElement>('.messages_day_group');

                if (
                    section &&
                    Array.from(
                        section.querySelectorAll<HTMLElement>(
                            '.messages_item, .messages_system',
                        ),
                    ).every((item) =>
                        freshSet.has(item.dataset.motionKey as string),
                    )
                ) {
                    newDaySections.add(section);
                }
            });

            // A message that opens a new day takes the date chip's own open
            // animation below, the mirror of how the chip closes on delete.
            // The transform slide jumped when the chip appeared with it.
            if (previous && articles.length && !newDaySections.size) {
                const shift =
                    articles[articles.length - 1].getBoundingClientRect()
                        .bottom - previous.getBoundingClientRect().bottom;

                if (shift > 0) {
                    const timing = {
                        duration: 300,
                        easing: 'ease',
                    } as const;
                    // Land at the final bottom now, then hold further
                    // scroll-to-bottom calls until the slide has finished.
                    // While an earlier slide is still running, scrollHeight
                    // includes its transform overflow, so grow the scroll
                    // position by this message's height instead.
                    const sliding = Date.now() < enterSlideUntilRef.current;
                    ignoreScrollRef.current = true;
                    list.scrollTop = sliding
                        ? list.scrollTop + shift
                        : list.scrollHeight;
                    ignoreScrollRef.current = false;
                    enterSlideUntilRef.current =
                        Date.now() + timing.duration + 40;

                    // The shifted sections overflow the list's bottom while
                    // they slide in, which would flash a scrollbar (and
                    // jump the layout) in a chat that otherwise fits.
                    if (
                        list.style.overflowY === 'hidden' ||
                        (!sliding && list.scrollHeight <= list.clientHeight + 1)
                    ) {
                        list.style.overflowY = 'hidden';
                        window.clearTimeout(slideOverflowTimerRef.current);
                        slideOverflowTimerRef.current = window.setTimeout(
                            () => {
                                list.style.overflowY = '';
                            },
                            timing.duration + 40,
                        );
                    }

                    // `add` stacks with a slide that is still in flight, so
                    // a burst of messages keeps moving without a jump.
                    list.querySelectorAll<HTMLElement>(
                        '.messages_day_group',
                    ).forEach((section) => {
                        section.animate(
                            [
                                { transform: `translateY(${shift}px)` },
                                { transform: 'translateY(0)' },
                            ],
                            { ...timing, composite: 'add' },
                        );
                    });
                    articles.forEach((row) => {
                        row.animate([{ opacity: 0 }, { opacity: 1 }], timing);
                    });

                    return;
                }
            }
        }

        fresh.forEach((id: any) => {
            const element = document.querySelector<HTMLElement>(
                `[data-motion-key="${CSS.escape(id)}"]`,
            );
            element?.classList.add('messages_item_enter');

            // The message starts a new day: its date chip opens from zero.
            const section = element?.closest<HTMLElement>(
                '.messages_day_group',
            );
            const isNewDay =
                section &&
                Array.from(
                    section.querySelectorAll<HTMLElement>(
                        '.messages_item, .messages_system',
                    ),
                ).every((item) =>
                    freshSet.has(item.dataset.motionKey as string),
                );

            if (section && isNewDay && !openedDays.has(section)) {
                openedDays.add(section);
                animateDayChip(section, 'open');
            }
        });

        setMessageMotion((current) => {
            const next = { ...current };
            fresh.forEach((id: any) => {
                next[id] = 'from';
            });
            return next;
        });
    }, [messages, isChatLoading, conversationId]);

    useLayoutEffect(() => {
        const fromIds = Object.keys(messageMotion).filter(
            (id) => messageMotion[id] === 'from',
        );

        if (fromIds.length) {
            fromIds.forEach((id) => {
                const element = document.querySelector(
                    `[data-motion-key="${CSS.escape(id)}"]`,
                );
                if (element) {
                    void (element as HTMLElement).offsetHeight;
                }
            });

            if (stickToBottomRef.current) {
                enterFollowRef.current = true;
            }

            setMessageMotion((current) => {
                const next = { ...current };
                let changed = false;
                fromIds.forEach((id) => {
                    if (next[id] === 'from') {
                        next[id] = 'to';
                        changed = true;
                    }
                });
                return changed ? next : current;
            });
            return;
        }

        if (!enterFollowRef.current) {
            return;
        }

        enterFollowRef.current = false;
        let following = true;
        const follow = () => {
            if (!following || !stickToBottomRef.current) {
                return;
            }

            scrollMessagesToBottom();
            requestAnimationFrame(follow);
        };
        const stop = window.setTimeout(() => {
            following = false;
        }, 420);
        requestAnimationFrame(follow);

        return () => {
            following = false;
            window.clearTimeout(stop);
        };
    }, [messageMotion, scrollMessagesToBottom]);

    useEffect(() => {
        const ids = Object.keys(messageMotion).filter(
            (id) => messageMotion[id] === 'to',
        );

        if (!ids.length) {
            return;
        }

        const timer = window.setTimeout(() => {
            setMessageMotion((current) => {
                const next = { ...current };
                let changed = false;
                ids.forEach((id) => {
                    if (next[id] === 'to') {
                        delete next[id];
                        changed = true;
                    }
                });
                return changed ? next : current;
            });
        }, 420);

        return () => window.clearTimeout(timer);
    }, [messageMotion]);

    useEffect(() => {
        if (!Array.isArray(selectionIds)) {
            return;
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                captureListAnchor();
                setSelectionIds(null);
            }
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [selectionIds, captureListAnchor]);

    useEffect(() => {
        if (!replyTo && !editingMessage) {
            return;
        }

        const onKeyDown = (event: KeyboardEvent) => {
            if (event.key !== 'Escape') {
                return;
            }

            if (editingMessage) {
                setEditingMessage(null);
                setDraft('');
                return;
            }

            setReplyTo(null);
        };

        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [replyTo, editingMessage]);

    useEffect(() => {
        const el = listRef.current;
        if (!el) {
            return;
        }

        const closeMenu = () => {
            if (messageMenuRef.current?.source === 'touch') {
                return;
            }

            setMessageMenu(null);
        };
        el.addEventListener('scroll', closeMenu, { passive: true });

        return () => el.removeEventListener('scroll', closeMenu);
    }, [conversationId]);

    const isSelecting = Array.isArray(selectionIds);

    useLayoutEffect(() => {
        const pending = pendingScrollAnchorRef.current;
        if (!pending) {
            return;
        }

        pendingScrollAnchorRef.current = null;
        const el = listRef.current;
        if (!el) {
            return;
        }

        const hold = pending;
        restoringScrollRef.current = true;
        stickToBottomRef.current = hold.stick;
        if (hold.stick) {
            setIsAwayFromBottom(false);
        }

        const apply = () => {
            if (userBrokeHoldRef.current || jumpingToBottomRef.current) {
                restoringScrollRef.current = false;
                return;
            }

            const max = Math.max(0, el.scrollHeight - el.clientHeight);
            let next = hold.stick ? max : Math.min(hold.scrollTop, max);

            if (!hold.stick && hold.anchor) {
                const node = document.getElementById(hold.anchor.id);
                if (node) {
                    const delta =
                        node.getBoundingClientRect().top -
                        el.getBoundingClientRect().top -
                        hold.anchor.offset;
                    next = Math.min(max, Math.max(0, el.scrollTop + delta));
                }
            }

            if (Math.abs(el.scrollTop - next) <= 1) {
                return;
            }

            ignoreScrollRef.current = true;
            el.scrollTop = next;
            ignoreScrollRef.current = false;
        };

        const observer = new ResizeObserver(() => apply());
        observer.observe(el);
        for (const node of el.querySelectorAll('article[id^="message_"]')) {
            observer.observe(node);
        }

        apply();
        el.addEventListener('scroll', apply);

        const timer = window.setTimeout(() => {
            observer.disconnect();
            el.removeEventListener('scroll', apply);
            restoringScrollRef.current = false;
        }, 400);

        return () => {
            observer.disconnect();
            window.clearTimeout(timer);
            el.removeEventListener('scroll', apply);
            restoringScrollRef.current = false;
        };
    }, [isSelecting]);

    const openMessageMenu = (event: any, items: any, message: any) => {
        if (isSelecting) {
            event.preventDefault();
            event.stopPropagation();
            return;
        }

        if (!items.length || !message) {
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        const touch =
            event.source === 'touch' ||
            event.pointerType === 'touch' ||
            window.matchMedia('(hover: none) and (pointer: coarse)').matches;
        const article = document.getElementById(`message_${message._id}`);
        const bubble = article?.querySelector('.messages_bubble');
        const rect = bubble?.getBoundingClientRect();
        const anchor =
            article && rect
                ? {
                      top: rect.top,
                      left: rect.left,
                      width: rect.width,
                      height: rect.height,
                      own: article.classList.contains('messages_item_own'),
                  }
                : null;

        if (
            messageMenuRef.current &&
            String(messageMenuRef.current.messageId) === String(message._id)
        ) {
            return;
        }

        const nextMenu = {
            x: event.clientX,
            y: event.clientY,
            items,
            message,
            messageId: message._id,
            source: touch && anchor ? 'touch' : 'mouse',
            anchor,
        };
        messageMenuRef.current = nextMenu;
        setMessageMenu(nextMenu);
    };

    useLayoutEffect(() => {
        const el = listRef.current;
        if (!el || isChatLoading) {
            return;
        }

        if (messagesConversationIdRef.current !== conversationId) {
            return;
        }

        const heights = new WeakMap<Element, number>();
        const observer = new ResizeObserver((entries) => {
            if (restoringScrollRef.current) {
                for (const entry of entries) {
                    const next =
                        entry.borderBoxSize?.[0]?.blockSize ??
                        entry.contentRect.height;
                    heights.set(entry.target, next);
                }
                return;
            }

            let deltaAbove = 0;

            for (const entry of entries) {
                const next =
                    entry.borderBoxSize?.[0]?.blockSize ??
                    entry.contentRect.height;
                const prev = heights.get(entry.target);
                heights.set(entry.target, next);

                if (prev == null) {
                    continue;
                }

                const delta = next - prev;
                if (!delta) {
                    continue;
                }

                const listTop = el.getBoundingClientRect().top;
                const bottom = entry.target.getBoundingClientRect().bottom;
                if (bottom - delta <= listTop + 1) {
                    deltaAbove += delta;
                }
            }

            if (stickToBottomRef.current && !userGestureRef.current) {
                scrollMessagesToBottom();
                return;
            }

            if (deltaAbove) {
                ignoreScrollRef.current = true;
                el.scrollTop += deltaAbove;
                ignoreScrollRef.current = false;
            }
        });

        // Observe only rows that are new. Re-observing every row on each
        // messages change made the observer replay a callback for the whole
        // list, right while the new message was animating in.
        const observed = new WeakSet<Element>();
        const observeNewRows = () => {
            for (const child of el.querySelectorAll(
                'article[id^="message_"]',
            )) {
                if (!observed.has(child)) {
                    observed.add(child);
                    observer.observe(child);
                }
            }
        };

        observeNewRows();
        const mutations = new MutationObserver(observeNewRows);
        mutations.observe(el, { childList: true, subtree: true });

        return () => {
            observer.disconnect();
            mutations.disconnect();
        };
    }, [conversationId, isChatLoading, scrollMessagesToBottom]);

    useLayoutEffect(() => {
        if (isChatLoading) {
            return;
        }

        if (messagesConversationIdRef.current !== conversationId) {
            return;
        }

        if (userGestureRef.current) {
            settlingScrollRef.current = false;
            return;
        }

        if (!stickToBottomRef.current) {
            settlingScrollRef.current = false;
            return;
        }

        if (smoothEnterScrollRef.current) {
            smoothEnterScrollRef.current = false;
            settlingScrollRef.current = false;
            return;
        }

        scrollMessagesToBottom();
        setIsAwayFromBottom(false);
        const frame = requestAnimationFrame(() => {
            scrollMessagesToBottom();
            settlingScrollRef.current = false;
        });
        return () => cancelAnimationFrame(frame);
    }, [messages, isChatLoading, conversationId, scrollMessagesToBottom]);

    useEffect(() => {
        if (
            !conversationId ||
            isChatLoading ||
            !window.matchMedia('(hover: hover) and (pointer: fine)').matches
        ) {
            return;
        }

        const frame = requestAnimationFrame(() => {
            const active = document.activeElement as HTMLElement | null;

            if (
                active?.matches('input, textarea, [contenteditable="true"]') &&
                active !== composerInputRef.current
            ) {
                return;
            }

            composerInputRef.current?.focus({ preventScroll: true });
        });

        return () => cancelAnimationFrame(frame);
    }, [conversationId, isChatLoading]);

    const handleStartReply = (message: any) => {
        setEditingMessage(null);
        setReplyTo(message);

        composerInputRef.current?.focus({ preventScroll: true });
    };

    const scrollListToNode = (
        node: HTMLElement | null,
        block: 'center' | 'start',
    ) => {
        const el = listRef.current;

        if (!el || !node) {
            return;
        }

        const listRect = el.getBoundingClientRect();
        const nodeRect = node.getBoundingClientRect();
        let top = el.scrollTop + (nodeRect.top - listRect.top);

        if (block === 'center') {
            top -= (el.clientHeight - nodeRect.height) / 2;
        }

        const max = Math.max(0, el.scrollHeight - el.clientHeight);
        top = Math.min(max, Math.max(0, top));
        stickToBottomRef.current = false;
        jumpingToBottomRef.current = false;
        clearJumpScrollEnd();
        setIsAwayFromBottom(true);
        ignoreScrollRef.current = true;

        let finished = false;
        const finish = () => {
            if (finished) {
                return;
            }

            finished = true;
            window.clearTimeout(timer);
            el.removeEventListener('scrollend', finish);
            ignoreScrollRef.current = false;
            const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
            const away = distance >= 80;
            stickToBottomRef.current = !away;
            setIsAwayFromBottom(away);
        };

        el.addEventListener('scrollend', finish);
        const timer = window.setTimeout(finish, 800);
        el.scrollTo({ top, behavior: 'smooth' });
    };

    const scrollToMessageDay = (groupKey: any) => {
        scrollListToNode(
            document.getElementById(`messages_day_${groupKey}`),
            'start',
        );
    };

    const scrollListToNodeRef = useRef(scrollListToNode);
    useLayoutEffect(() => {
        scrollListToNodeRef.current = scrollListToNode;
    });

    useEffect(() => {
        if (!searchCurrentId) {
            return;
        }

        const frame = requestAnimationFrame(() =>
            scrollListToNodeRef.current(
                document.getElementById(`message_${searchCurrentId}`),
                'center',
            ),
        );
        return () => cancelAnimationFrame(frame);
    }, [searchCurrentId]);

    useEffect(() => {
        if (!replyTo || isChatLoading) {
            return;
        }

        const focusAtEnd = () => {
            const field = composerInputRef.current;
            if (!field) {
                return;
            }

            field.focus({ preventScroll: true });
            const end = field.value.length;
            field.setSelectionRange(end, end);
        };

        const frame = requestAnimationFrame(() => {
            focusAtEnd();
            requestAnimationFrame(focusAtEnd);
        });

        return () => cancelAnimationFrame(frame);
    }, [replyTo, isChatLoading]);

    const clearSelection = () => {
        captureListAnchor();
        const active = document.activeElement;
        if (
            active instanceof HTMLElement &&
            active.closest('.messages_selection_bar')
        ) {
            active.blur();
        }
        setSelectionIds(null);
    };

    const startSelection = (message: any) => {
        if (!message || message.deleted_at) {
            return;
        }

        captureListAnchor();
        setMessageMenu(null);
        setSelectionIds([String(message._id)]);
    };

    const toggleMessageSelection = (message: any) => {
        if (!message || message.deleted_at) {
            return;
        }

        const id = String(message._id);

        // Unselecting the last message leaves select mode, same as closing it.
        if (
            Array.isArray(selectionIds) &&
            selectionIds.length === 1 &&
            selectionIds[0] === id
        ) {
            captureListAnchor();
            setSelectionIds(null);
            return;
        }

        setSelectionIds((current: any) => {
            if (!Array.isArray(current)) {
                return current;
            }

            if (current.includes(id)) {
                return current.filter((item: any) => item !== id);
            }

            return [...current, id];
        });
    };

    const clearTextSelection = () => {
        const clear = () => {
            const field = composerInputRef.current;
            if (field && document.activeElement === field) {
                return;
            }

            window.getSelection()?.removeAllRanges();
        };

        clear();
        requestAnimationFrame(clear);
    };

    const preventRepeatedClickSelection = (event: any) => {
        if (event.detail > 1) {
            event.preventDefault();
            clearTextSelection();
        }
    };

    const handleMessageDoubleClick = (event: any, message: any) => {
        event.preventDefault();
        clearTextSelection();

        if (isSelecting || !message || message.deleted_at || isChatLoading) {
            return;
        }

        if (
            event.target.closest(
                "a, button, input, textarea, [contenteditable='true']",
            )
        ) {
            return;
        }

        const stamp = event.timeStamp;
        if (stamp - lastReplyGestureRef.current < 500) {
            return;
        }

        lastReplyGestureRef.current = stamp;
        handleStartReply(message);
    };

    const handleStartEdit = (message: any) => {
        setReplyTo(null);
        setEditingMessage(message);
        setDraft(message.text || '');
    };

    const handleCancelEdit = () => {
        setEditingMessage(null);
        setDraft('');
    };

    const composerContext = editingMessage
        ? {
              message: editingMessage,
              title: 'Editing',
              ...getQuoteContent(editingMessage),
              onClose: handleCancelEdit,
              closeLabel: 'Cancel editing',
          }
        : replyTo
          ? {
                message: replyTo,
                title: `Reply to ${getQuoteContent(replyTo).author}`,
                ...getQuoteContent(replyTo),
                onClose: () => setReplyTo(null),
                closeLabel: 'Cancel reply',
            }
          : null;
    const composerContextRef = useRef<any>(null);
    composerContextRef.current = composerContext;
    const contextSignature = editingMessage
        ? `edit:${editingMessage._id}:${editingMessage.text || ''}`
        : replyTo
          ? `reply:${replyTo._id}:${replyTo.text || ''}:${replyTo.deleted_at || ''}`
          : '';
    const [contextFrame, setContextFrame] = useState<any>(null);
    const [contextOpen, setContextOpen] = useState(false);

    useLayoutEffect(() => {
        if (contextSignature) {
            setContextFrame(composerContextRef.current);
            return;
        }

        setContextOpen(false);
    }, [contextSignature]);

    useEffect(() => {
        if (!contextSignature) {
            const timer = window.setTimeout(() => setContextFrame(null), 320);
            return () => window.clearTimeout(timer);
        }

        const frame = window.requestAnimationFrame(() => setContextOpen(true));
        return () => window.cancelAnimationFrame(frame);
    }, [contextSignature]);

    const handleReplyPreviewClick = (preview: any) => {
        if (!preview || preview.deleted || preview.deleted_at) {
            return;
        }

        const element = document.getElementById(`message_${preview._id}`);
        scrollListToNode(element, 'center');
        element?.classList.add('messages_item_highlight');
        setTimeout(() => {
            element?.classList.remove('messages_item_highlight');
        }, 1600);
    };

    const focusComposer = () => {
        const field = composerInputRef.current;
        if (!field || document.activeElement === field) {
            return;
        }

        field.focus({ preventScroll: true });
    };

    const holdComposerFocus = () => {
        focusComposer();
        requestAnimationFrame(() => {
            focusComposer();
            requestAnimationFrame(focusComposer);
        });
    };

    const clearLongPress = () => {
        const current = longPressRef.current;
        if (!current) {
            return;
        }

        window.clearTimeout(current.timer);
        longPressRef.current = null;
    };

    const handleMessageTouchStart = (
        event: any,
        actionItems: any,
        message: any,
    ) => {
        if (isSelecting || messageMenu || event.touches?.length !== 1) {
            return;
        }

        if (event.target.closest('button, input, textarea')) {
            return;
        }

        const touch = event.touches[0];
        const startX = touch.clientX;
        const startY = touch.clientY;
        const timer = window.setTimeout(() => {
            longPressRef.current = null;
            suppressMessageClickRef.current = true;
            clearTextSelection();
            openMessageMenu(
                {
                    preventDefault() {},
                    stopPropagation() {},
                    clientX: startX,
                    clientY: startY,
                    source: 'touch',
                },
                actionItems,
                message,
            );
        }, 480);

        longPressRef.current = { timer, startX, startY };
    };

    const handleMessageTouchMove = (event: any) => {
        const current = longPressRef.current;
        const touch = event.touches?.[0];
        if (!current || !touch) {
            return;
        }

        if (
            Math.hypot(
                touch.clientX - current.startX,
                touch.clientY - current.startY,
            ) > 10
        ) {
            clearLongPress();
        }
    };

    const handleMessageTouchEnd = (event: any) => {
        clearLongPress();
        if (!suppressMessageClickRef.current) {
            return;
        }

        event.preventDefault();
        window.setTimeout(() => {
            suppressMessageClickRef.current = false;
        }, 400);
    };

    const finishMessageEnter = (motionKey: string) => {
        setMessageMotion((current) => {
            if (!(motionKey in current)) {
                return current;
            }

            const next = { ...current };
            delete next[motionKey];
            return next;
        });
    };

    const handleSend = async () => {
        const text = draftRef.current.trim();
        if (
            !text ||
            !conversationId ||
            (editingMessage && isSending) ||
            isChatLoading ||
            sendLockRef.current
        ) {
            return;
        }

        sendLockRef.current = true;
        let holdsLock = true;
        holdComposerFocus();
        if (typingConversationRef.current === conversationId) {
            typingConversationRef.current = null;
        }
        notifyTypingStop(conversationId);

        try {
            if (editingMessage) {
                const original = editingMessage;
                setMessages((current: any) =>
                    current.map((item: any) =>
                        item._id === original._id
                            ? {
                                  ...item,
                                  text,
                                  edited_at:
                                      item.edited_at ||
                                      new Date().toISOString(),
                              }
                            : item,
                    ),
                );
                setEditingMessage(null);
                setDraft('');
                setIsSending(true);
                let result;
                try {
                    result = await editMessage(original._id, { text });
                } finally {
                    setIsSending(false);
                }

                if (!result?.status) {
                    setMessages((current: any) =>
                        current.map((item: any) =>
                            item._id === original._id
                                ? {
                                      ...item,
                                      text: original.text,
                                      edited_at: original.edited_at ?? null,
                                  }
                                : item,
                        ),
                    );
                    setEditingMessage(original);
                    setDraft(text);
                    showToast?.({
                        type: 'error',
                        message:
                            result?.message || 'Could not edit the message',
                    });
                    return;
                }

                upsertMessage(result.data);
                setConversations((current: any) => {
                    const existing = current.find(
                        (item: any) => item._id === conversationId,
                    );
                    if (!existing) {
                        return current;
                    }

                    return upsertConversationInList(current, {
                        ...existing,
                        last_message_text: messagePreviewText(result.data),
                        last_message_sender_name:
                            result.data?.sender?.nick_name ||
                            profile.nick_name ||
                            '',
                        last_message_at: result.data.created_at,
                    });
                });
                return;
            }

            const pendingId = `pending-${crypto.randomUUID()}`;
            const optimistic = {
                _id: pendingId,
                local_key: pendingId,
                conversation_id: conversationId,
                sender: {
                    _id: profile._id,
                    nick_name: profile.nick_name,
                    avatar: profile.avatar,
                },
                text,
                reply_to: replyTo?._id || null,
                reply_preview: replyTo
                    ? {
                          _id: replyTo._id,
                          text: replyTo.deleted_at ? '' : replyTo.text,
                          deleted: Boolean(replyTo.deleted_at),
                          sender: replyTo.sender,
                      }
                    : null,
                deleted_at: null,
                created_at: new Date().toISOString(),
                is_own: true,
                status: 'sending',
            };

            stickToBottomRef.current = true;
            setMessages((current: any) => [...current, optimistic]);
            setConversations((current: any) => {
                const existing = current.find(
                    (item: any) => item._id === conversationId,
                );
                if (!existing) {
                    return current;
                }

                return upsertConversationInList(current, {
                    ...existing,
                    last_message_text: messagePreviewText(optimistic),
                    last_message_at: optimistic.created_at,
                    last_message_is_own: true,
                    last_message_status: 'sending',
                });
            });
            setDraft('');
            setReplyTo(null);
            pinMessagesToBottom();

            // The composer is free again right away, so a quick second
            // message is its own send instead of piling into the draft. The
            // requests still go out one at a time, in order.
            sendLockRef.current = false;
            holdsLock = false;

            const task = sendChainRef.current.then(() =>
                sendMessage(conversationId, {
                    text,
                    replyTo: replyTo?._id,
                }),
            );
            sendChainRef.current = task.catch(() => null);
            const result = await task;

            if (!result?.status) {
                setMessages((current: any) =>
                    current.filter((item: any) => item._id !== pendingId),
                );
                void loadConversations(true);
                showToast?.({
                    type: 'error',
                    message: result?.message || 'Could not send the message',
                });
                return;
            }

            settledMessageIdsRef.current?.add(String(result.data._id));
            settledMessageIdsRef.current?.add(pendingId);

            setMessages((current: any) => {
                const filtered = current.filter(
                    (item: any) => item._id !== pendingId,
                );

                if (deletedMessageIdsRef.current.has(String(result.data._id))) {
                    return filtered;
                }
                const exists = filtered.some(
                    (item: any) => item._id === result.data._id,
                );

                if (exists) {
                    const existing = filtered.find(
                        (item: any) => item._id === result.data._id,
                    );
                    const merged = {
                        ...existing,
                        ...result.data,
                        status: existing.status === 'read' ? 'read' : 'sent',
                        local_key: existing.local_key || pendingId,
                    };

                    // The socket echo already put this message on screen.
                    if (
                        filtered.length === current.length &&
                        sameMessageContent(existing, merged)
                    ) {
                        return current;
                    }

                    return filtered.map((item: any) =>
                        item._id === result.data._id ? merged : item,
                    );
                }

                return [
                    ...filtered,
                    { ...result.data, status: 'sent', local_key: pendingId },
                ];
            });

            setConversations((current: any) => {
                const existing = current.find(
                    (item: any) => item._id === conversationId,
                );
                if (!existing) {
                    return current;
                }

                return upsertConversationInList(current, {
                    ...existing,
                    last_message_text: messagePreviewText(result.data),
                    last_message_sender_name:
                        result.data?.sender?.nick_name ||
                        profile.nick_name ||
                        '',
                    last_message_at: result.data.created_at,
                    last_message_is_own: true,
                    last_message_status: 'sent',
                    unread: 0,
                });
            });
        } finally {
            if (holdsLock) {
                sendLockRef.current = false;
            }
        }
    };

    const handleComposerKeyDown = (event: any) => {
        if (event.key === 'Escape') {
            if (editingMessage) {
                event.preventDefault();
                handleCancelEdit();
            } else if (replyTo) {
                event.preventDefault();
                setReplyTo(null);
            }
            return;
        }

        if (
            event.key !== 'Enter' ||
            event.shiftKey ||
            event.nativeEvent.isComposing
        ) {
            return;
        }

        event.preventDefault();
        handleSend();
    };

    const finishMessageLeave = (messageId: any) => {
        const id = String(messageId);
        leavingIdsRef.current.delete(id);
        setSelectionIds((current: any) => {
            if (!Array.isArray(current) || !current.includes(id)) {
                return current;
            }

            const rest = current.filter((item: any) => item !== id);

            return rest.length ? rest : null;
        });
        setLeavingHeights((current: any) => {
            if (!(id in current)) {
                return current;
            }

            const next = { ...current };
            delete next[id];
            return next;
        });
        setMessages((current: any) =>
            current.filter((item: any) => String(item._id) !== id),
        );
    };

    const beginMessageLeave = (messageId: any) => {
        const id = String(messageId);
        deletedMessageIdsRef.current.add(id);

        if (leavingIdsRef.current.has(id)) {
            return;
        }

        const element = document.getElementById(`message_${id}`);

        if (!element) {
            finishMessageLeave(id);
            return;
        }

        leavingIdsRef.current.add(id);

        // The day's last message: its date chip closes to zero with it.
        const section = element.closest<HTMLElement>('.messages_day_group');
        const isDayEnding =
            section &&
            Array.from(
                section.querySelectorAll<HTMLElement>(
                    '.messages_item, .messages_system',
                ),
            ).every(
                (item) =>
                    item.id.startsWith('message_') &&
                    leavingIdsRef.current.has(item.id.slice(8)),
            );

        if (section && isDayEnding) {
            animateDayChip(section, 'close');
        }

        setLeavingHeights((current: any) => ({
            ...current,
            [id]: element.offsetHeight,
        }));
        window.setTimeout(() => {
            if (leavingIdsRef.current.has(id)) {
                finishMessageLeave(id);
            }
        }, 420);
        setReplyTo((current: any) =>
            current && String(current._id) === id ? null : current,
        );

        if (editingMessage && String(editingMessage._id) === id) {
            setEditingMessage(null);
            setDraft('');
        }
    };

    beginMessageLeaveRef.current = beginMessageLeave;

    const restoreMessages = (restored: any[]) => {
        const ids = restored.map((item: any) => String(item._id));

        ids.forEach((id: any) => {
            deletedMessageIdsRef.current.delete(id);
            leavingIdsRef.current.delete(id);
        });
        // A day chip that was closing with these messages opens back up.
        document
            .querySelectorAll<HTMLElement>(
                '.messages_day_group, .messages_date_divider',
            )
            .forEach((node) => {
                node.getAnimations()
                    .filter((animation) => !('animationName' in animation))
                    .forEach((animation) => animation.cancel());
                node.style.overflow = '';
            });
        setLeavingHeights((current: any) => {
            if (!ids.some((id: any) => id in current)) {
                return current;
            }

            const next = { ...current };
            ids.forEach((id: any) => delete next[id]);
            return next;
        });
        setMessages((current: any) => {
            const next = [...current];

            restored.forEach((message: any) => {
                if (next.some((item: any) => item._id === message._id)) {
                    return;
                }

                const at = new Date(message.created_at).getTime();
                const index = next.findIndex(
                    (item: any) => new Date(item.created_at).getTime() > at,
                );
                next.splice(index === -1 ? next.length : index, 0, message);
            });

            return next;
        });
    };

    const handleDelete = async (messageId: any) => {
        const message = messages.find(
            (item: any) => String(item._id) === String(messageId),
        );

        beginMessageLeave(messageId);

        const result = await deleteMessage(messageId);
        if (!result?.status) {
            if (message) {
                restoreMessages([message]);
            }
            showToast?.({
                type: 'error',
                message: result?.message || 'Could not delete the message',
            });
        }
    };

    const copyText = async (text: any) => {
        try {
            await navigator.clipboard.writeText(String(text ?? ''));
            showToast?.({ type: 'success', message: 'Copied' });
        } catch {
            showToast?.({ type: 'error', message: 'Could not copy' });
        }
    };

    const messageAuthorName = (message: any) =>
        message?.is_own
            ? profile?.nick_name || 'You'
            : message?.sender?.nick_name || 'User';

    // One reaction per person: tapping the one you have removes it, any other
    // replaces it. Shown at once, put right by the server's answer.
    const handleReactMessage = async (message: any, emoji: string) => {
        if (
            !message ||
            message.deleted_at ||
            String(message._id).startsWith('pending-')
        ) {
            return;
        }

        const me = String(profile?._id);
        const before = message.reactions || [];
        const rest = before.filter((item: any) => String(item.user_id) !== me);
        const mine = before.find((item: any) => String(item.user_id) === me);
        const next = mine?.emoji === emoji ? null : emoji;
        const apply = (reactions: any) =>
            setMessages((current: any) =>
                current.map((item: any) =>
                    String(item._id) === String(message._id)
                        ? { ...item, reactions }
                        : item,
                ),
            );

        apply(
            next
                ? [
                      ...rest,
                      {
                          user_id: me,
                          emoji: next,
                          created_at: new Date().toISOString(),
                      },
                  ]
                : rest,
        );

        const result = await reactToMessage(message._id, next);
        if (result?.status) {
            apply(result.data?.reactions || []);
        } else {
            apply(before);
            showToast?.({
                type: 'error',
                message: result?.message || 'Could not react',
            });
        }
    };

    const handleCopyMessage = (message: any) => {
        if (!message || message.deleted_at) {
            return;
        }

        void copyText(message.text || '');
    };

    const selectedMessages = isSelecting
        ? messages
              .filter(
                  (item: any) =>
                      selectionIds.includes(String(item._id)) &&
                      !item.deleted_at &&
                      !(String(item._id) in leavingHeights),
              )
              .sort(
                  (a: any, b: any) =>
                      new Date(a.created_at).getTime() -
                      new Date(b.created_at).getTime(),
              )
        : [];

    const handleCopySelection = () => {
        if (!selectedMessages.length) {
            return;
        }

        const text = selectedMessages
            .map(
                (item: any) =>
                    `${messageAuthorName(item)}:\n${item.text || ''}`,
            )
            .join('\n\n');

        void copyText(text);
        clearSelection();
    };

    const handleDeleteSelection = async () => {
        if (!selectedMessages.length || isDeletingSelection) {
            return;
        }

        const pendingIds = selectedMessages
            .map((item: any) => String(item._id))
            .filter((id: any) => id.startsWith('pending-'));
        const ids = selectedMessages
            .map((item: any) => String(item._id))
            .filter((id: any) => !id.startsWith('pending-'));

        pendingIds.forEach((id: any) => beginMessageLeave(id));

        if (!ids.length) {
            return;
        }

        const removed = messages.filter((item: any) =>
            ids.includes(String(item._id)),
        );

        // The selection stays during the exit animation so the outline holds;
        // finishMessageLeave drops each id as its message is removed.
        ids.forEach((id: any) => beginMessageLeave(id));

        setIsDeletingSelection(true);
        let result;
        try {
            result = await deleteMessages(ids);
        } finally {
            setIsDeletingSelection(false);
        }

        if (!result?.status) {
            restoreMessages(removed);
            showToast?.({
                type: 'error',
                message: result?.message || 'Could not delete the messages',
            });
        }
    };

    const confirmDeleteMessages = (count: number, onConfirm: () => void) => {
        showModalWindow({
            title: count === 1 ? 'Delete message?' : 'Delete messages?',
            subtitle: count === 1 ? undefined : `${count} selected`,
            icon: <DeleteIcon />,
            size: 'small',
            showCloseButton: false,
            closeFunc: () => {},
            content: getDeleteMessagesModalContent({
                count,
                requestCloseModal,
                onConfirm,
            }),
        });
    };

    const confirmDeleteMessage = (messageId: any) =>
        confirmDeleteMessages(1, () => void handleDelete(messageId));

    const confirmDeleteSelection = () => {
        if (!selectedMessages.length || isDeletingSelection) {
            return;
        }

        confirmDeleteMessages(
            selectedMessages.length,
            () => void handleDeleteSelection(),
        );
    };

    const messageActionHandlers = {
        onReply: handleStartReply,
        onEdit: handleStartEdit,
        onDelete: confirmDeleteMessage,
        onCopy: handleCopyMessage,
        onSelect: startSelection,
        icons: {
            reply: ReplyIcon,
            copy: CopyIcon,
            edit: EditIcon,
            delete: DeleteIcon,
            select: TickCircleIcon,
        },
    };

    const activeListItem = useMemo(
        () => conversations.find((item: any) => item._id === conversationId),
        [conversations, conversationId],
    );

    const participant =
        activeConversation?.participant || activeListItem?.participant;
    const groupChat =
        isGroupChat(activeConversation) || isGroupChat(activeListItem);
    const groupItem = isGroupChat(activeConversation)
        ? activeConversation
        : activeListItem;
    const isGroupAdmin = groupItem?.my_role === 'admin';
    const groupMembers = Array.isArray(groupItem?.members)
        ? groupItem.members
        : [];
    const groupCount = groupMembers.length || groupItem?.member_count || 0;
    const groupOnline = groupMembers.filter(
        (member: any) => onlineByUserId[String(member._id)],
    ).length;
    const participantVisible = canShowPresence(participant);
    const participantOnline =
        participantVisible && Boolean(onlineByUserId[String(participant?._id)]);
    const participantTyping = Boolean(
        typingByConversationId[String(conversationId)],
    );
    const participantLastSeen = participantVisible
        ? lastSeenLabel(
              activityAtByUserId[String(participant?._id)] ||
                  participant?.last_activity_at,
          )
        : '';
    const tabUnread = useMemo(() => {
        const unread: Record<string, number> = { direct: 0, groups: 0 };
        conversations.forEach((item: any) => {
            unread[isGroupChat(item) ? 'groups' : 'direct'] +=
                Number(item.unread) || 0;
        });
        return unread;
    }, [conversations]);

    const listTabs = useMemo(
        () =>
            LIST_TABS.map((tab) => ({
                ...tab,
                badge: tabUnread[tab.key],
            })),
        [tabUnread],
    );

    const visibleConversations = useMemo(() => {
        const needle = conversationFilter
            .trim()
            .replace(/^@/, '')
            .toLowerCase();
        const inTab =
            listTab === 'all'
                ? conversations
                : conversations.filter(
                      (item: any) =>
                          isGroupChat(item) === (listTab === 'groups'),
                  );

        if (!needle) {
            return inTab;
        }

        return inTab.filter((item: any) =>
            (isGroupChat(item)
                ? item.title || 'Group'
                : item.participant?.nick_name || ''
            )
                .toLowerCase()
                .includes(needle),
        );
    }, [conversations, conversationFilter, listTab]);

    const peopleNeedle = conversationFilter.trim().replace(/^@/, '');

    useEffect(() => {
        if (peopleNeedle.length < 2) {
            return;
        }

        let cancelled = false;
        const timer = window.setTimeout(async () => {
            const users = await searchUsers(peopleNeedle);

            if (!cancelled) {
                setFoundPeople({
                    needle: peopleNeedle,
                    users: Array.isArray(users) ? users : [],
                });
            }
        }, 300);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [peopleNeedle]);

    const startChatWith = async (userId: any) => {
        if (startingChatId) {
            return;
        }

        setStartingChatId(userId);
        try {
            await startConversationWithUser(userId, navigate, showToast);
            setConversationFilter('');
        } finally {
            setStartingChatId(null);
        }
    };

    const peopleToStart = useMemo(() => {
        if (foundPeople.needle !== peopleNeedle || listTab === 'groups') {
            return [];
        }

        const known = new Set(
            conversations
                .filter((item: any) => !isGroupChat(item))
                .map((item: any) => String(item.participant?._id)),
        );

        return foundPeople.users.filter(
            (user: any) =>
                user?._id &&
                String(user._id) !== String(profile?._id) &&
                !known.has(String(user._id)),
        );
    }, [foundPeople, peopleNeedle, conversations, profile?._id, listTab]);

    const directPeople = useMemo(
        () =>
            conversations
                .filter((item: any) => !isGroupChat(item) && item.participant)
                .map((item: any) => item.participant),
        [conversations],
    );

    const knownNickByUserId = useMemo(() => {
        const map: Record<string, string> = {};

        conversations.forEach((item: any) => {
            const other = item.participant;
            if (other?._id && other?.nick_name) {
                map[String(other._id)] = other.nick_name;
            }
        });

        (activeConversation?.members || []).forEach((member: any) => {
            if (member?._id && member?.nick_name) {
                map[String(member._id)] = member.nick_name;
            }
        });

        return map;
    }, [conversations, activeConversation]);

    const typingUserIds = useMemo(() => {
        const ids = new Set<string>();

        Object.values(typingByConversationId).forEach((users: any) =>
            Object.keys(users || {}).forEach((id) => ids.add(id)),
        );

        return [...ids];
    }, [typingByConversationId]);

    useEffect(() => {
        const missing = typingUserIds.filter(
            (id) => !knownNickByUserId[id] && !fetchedNickByUserId[id],
        );

        if (!missing.length) {
            return;
        }

        let cancelled = false;

        void getUsersByIds(missing).then((users: any) => {
            if (cancelled || !Array.isArray(users) || !users.length) {
                return;
            }

            setFetchedNickByUserId((current: any) => {
                const next = { ...current };
                users.forEach((user: any) => {
                    if (user?._id) {
                        next[String(user._id)] = user.nick_name || 'Someone';
                    }
                });
                return next;
            });
        });

        return () => {
            cancelled = true;
        };
    }, [typingUserIds, knownNickByUserId, fetchedNickByUserId]);

    const typingNamesFor = useCallback(
        (id: any) =>
            Object.keys(typingByConversationId[String(id)] || {})
                .map(
                    (userId) =>
                        knownNickByUserId[userId] ||
                        fetchedNickByUserId[userId] ||
                        'Someone',
                )
                .join(', '),
        [typingByConversationId, knownNickByUserId, fetchedNickByUserId],
    );

    const groupTypingNames = typingNamesFor(conversationId);

    const groupMemberIds = (activeConversation?.members || [])
        .map((member: any) => String(member._id))
        .join(',');

    const watchedUserIds = useMemo(() => {
        const ids = conversations
            .map((item: any) => item.participant?._id)
            .filter(Boolean)
            .map(String);

        if (participant?._id) {
            ids.push(String(participant._id));
        }

        groupMemberIds
            .split(',')
            .filter(Boolean)
            .forEach((id: string) => ids.push(id));

        return [...new Set(ids)];
    }, [conversations, participant?._id, groupMemberIds]);

    useEffect(() => {
        if (!watchedUserIds.length) {
            return;
        }

        let cancelled = false;

        void loadOnlineStatusForUsers(watchedUserIds).then((statusMap: any) => {
            if (!cancelled) {
                setOnlineByUserId(statusMap);
            }
        });

        const unsubscribe = subscribePresenceChanges(
            (userId: any, online: any, at: any) => {
                if (cancelled) {
                    return;
                }
                setOnlineByUserId((current: any) => ({
                    ...current,
                    [userId]: online,
                }));
                if (at) {
                    setActivityAtByUserId((current: any) => ({
                        ...current,
                        [userId]: at,
                    }));
                }
            },
        );

        return () => {
            cancelled = true;
            void unsubscribe();
        };
    }, [watchedUserIds]);

    const messageDayGroups = useMemo(
        () => buildMessageDayGroups(messages),
        [messages],
    );

    const messageById = useMemo(
        () => new Map(messages.map((item: any) => [String(item._id), item])),
        [messages],
    );

    // In-chat search runs on the client: message texts are encrypted at rest
    // with a random IV, so the server cannot match them. Older pages are
    // pulled in when the loaded history has no (more) hits.
    const needle = searchOpen ? searchNeedle(searchQuery) : '';
    const needleRef = useRef(needle);
    const searchMatchIds = useMemo(
        () =>
            needle
                ? messages
                      .filter((item: any) => messageMatches(item, needle))
                      .map((item: any) => String(item._id))
                : [],
        [messages, needle],
    );
    const searchMatchIdsRef = useRef(searchMatchIds);
    const loadOlderRef = useRef(loadOlderMessages);
    useLayoutEffect(() => {
        needleRef.current = needle;
        searchMatchIdsRef.current = searchMatchIds;
        loadOlderRef.current = loadOlderMessages;
    });
    const searchIndex = searchCurrentId
        ? searchMatchIds.indexOf(searchCurrentId)
        : -1;

    const searchOlder = useCallback(async (token: number) => {
        setIsSearchingOlder(true);
        try {
            for (
                let page = 0;
                page < SEARCH_MAX_PAGES && hasOlderRef.current;
                page += 1
            ) {
                const older = await loadOlderRef.current();
                if (token !== searchTokenRef.current) {
                    return;
                }

                const hits = older.filter((item: any) =>
                    messageMatches(item, needleRef.current),
                );
                if (hits.length) {
                    setSearchCurrentId(String(hits[hits.length - 1]._id));
                    return;
                }
                if (!older.length) {
                    return;
                }
            }
        } finally {
            if (token === searchTokenRef.current) {
                setIsSearchingOlder(false);
            }
        }
    }, []);

    const changeSearchQuery = (value: string) => {
        setSearchQuery(value);
        setSearchCurrentId(null);
        setIsSearchingOlder(false);
    };

    useEffect(() => {
        const token = ++searchTokenRef.current;

        if (!needle) {
            return;
        }

        const timer = window.setTimeout(() => {
            if (token !== searchTokenRef.current) {
                return;
            }

            const ids = searchMatchIdsRef.current;
            if (ids.length) {
                setSearchCurrentId(ids[ids.length - 1]);
                return;
            }

            void searchOlder(token);
        }, 250);

        return () => window.clearTimeout(timer);
    }, [needle, searchOlder]);

    const goToOlderMatch = () => {
        if (!needle) {
            return;
        }
        if (searchIndex > 0) {
            setSearchCurrentId(searchMatchIds[searchIndex - 1]);
            return;
        }
        if (searchIndex === -1 && searchMatchIds.length) {
            setSearchCurrentId(searchMatchIds[searchMatchIds.length - 1]);
            return;
        }
        if (isSearchingOlder || !hasOlderRef.current) {
            return;
        }
        void searchOlder(++searchTokenRef.current);
    };

    const goToNewerMatch = () => {
        if (searchIndex >= 0 && searchIndex < searchMatchIds.length - 1) {
            setSearchCurrentId(searchMatchIds[searchIndex + 1]);
        }
    };

    const closeSearch = useCallback(() => {
        searchTokenRef.current += 1;
        setSearchOpen(false);
        setSearchQuery('');
        setSearchCurrentId(null);
        setIsSearchingOlder(false);
    }, []);

    useSearchHighlights({
        needle,
        matchIds: searchMatchIds,
        currentId: searchCurrentId,
        version: messages,
    });

    const applyGroupUpdate = useCallback((detail: any) => {
        setActiveConversation(detail);
        setConversations((current: any) =>
            upsertConversationInList(
                current,
                groupListPatch(
                    detail,
                    current.find((item: any) => item._id === detail._id),
                ),
            ),
        );
    }, []);

    const openCreateGroup = useCallback(() => {
        showModalWindow({
            title: 'New group',
            subtitle: 'Add a name, a photo and people',
            icon: <PeoplesIcon />,
            size: 'small',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <CreateGroupForm
                    profileId={profile?._id}
                    showToast={showToast}
                    onClose={requestCloseModal}
                    onCreated={(detail: any) => {
                        applyGroupUpdate(detail);
                        navigate(`/messages/${detail._id}`);
                    }}
                />
            ),
        });
    }, [
        showModalWindow,
        profile?._id,
        showToast,
        requestCloseModal,
        applyGroupUpdate,
        navigate,
    ]);

    const openNewChat = useCallback(() => {
        showModalWindow({
            title: 'New chat',
            subtitle: 'Who do you want to write to?',
            icon: <MessageIcon />,
            size: 'small',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <NewChatForm
                    profileId={profile?._id}
                    followIds={(profile?.follows || []).map((item: any) =>
                        String(item?._id ?? item),
                    )}
                    chatUserIds={directPeople.map((user: any) =>
                        String(user._id),
                    )}
                    onPick={async (userId: string) => {
                        const existing = conversations.find(
                            (item: any) =>
                                !isGroupChat(item) &&
                                String(item.participant?._id) === userId,
                        );
                        if (existing) {
                            navigate(`/messages/${existing._id}`);
                        } else {
                            await startConversationWithUser(
                                userId,
                                navigate,
                                showToast,
                            );
                        }
                        requestCloseModal();
                    }}
                />
            ),
        });
    }, [
        showModalWindow,
        profile?._id,
        profile?.follows,
        directPeople,
        conversations,
        requestCloseModal,
        navigate,
        showToast,
    ]);

    const groupPanelInline = Boolean(
        groupChat && isGroupChat(activeConversation) && isWide,
    );
    const groupPanelShown = groupPanelInline
        ? groupPanelPreferred
        : groupDrawerOpen;

    const toggleGroupPanel = useCallback(() => {
        if (!isWide) {
            setGroupDrawerOpen((current) => !current);
            return;
        }

        setGroupPanelPreferred((current) => {
            const next = !current;
            window.localStorage.setItem(GROUP_PANEL_KEY, next ? '1' : '0');
            return next;
        });
    }, [isWide]);

    const leaveActiveGroup = useCallback(() => {
        if (!isGroupChat(activeConversation)) {
            return;
        }

        confirmLeaveGroup({
            group: activeConversation,
            profileId: profile?._id,
            showModalWindow,
            requestCloseModal,
            showToast,
            onLeft: removeConversationFromState,
        });
    }, [
        activeConversation,
        profile?._id,
        showModalWindow,
        requestCloseModal,
        showToast,
        removeConversationFromState,
    ]);

    const openJoinPrompt = useCallback(
        (invite: any) => {
            let accepted = false;

            showModalWindow({
                title: invite?.title || 'Join this chat?',
                subtitle: `Invitation · ${Number(invite?.member_count) || 0} people`,
                icon: <ModalAvatar src={invite?.photo} />,
                size: 'small',
                showCloseButton: false,
                closeFunc: () => {
                    if (!accepted) {
                        navigate('/messages');
                    }
                },
                content: (
                    <JoinGroupPrompt
                        invite={invite}
                        onDecline={requestCloseModal}
                        onAccept={async () => {
                            const result = await joinGroup(invite._id);

                            if (!result?.status) {
                                showToast?.({
                                    type: 'error',
                                    message:
                                        result?.message ||
                                        'Could not join the chat',
                                });
                                return;
                            }

                            accepted = true;
                            requestCloseModal();
                            applyGroupUpdate(result.data);
                            setChatReloadKey((current) => current + 1);
                        }}
                    />
                ),
            });
        },
        [
            showModalWindow,
            requestCloseModal,
            navigate,
            showToast,
            applyGroupUpdate,
        ],
    );

    useEffect(() => {
        openJoinPromptRef.current = openJoinPrompt;
    }, [openJoinPrompt]);

    const openDeleteChatModal = useCallback(() => {
        if (!conversationId || !profile) {
            return;
        }

        showModalWindow({
            title: 'Delete chat?',
            subtitle: participant
                ? `With ${participant.nick_name || 'user'}`
                : 'Group chat',
            icon: <DeleteIcon />,
            size: 'small',
            showCloseButton: false,
            closeFunc: () => {},
            content: getDeleteChatModalContent({
                participant,
                conversationId,
                profile,
                requestCloseModal,
                showToast,
                onDeleted: removeConversationFromState,
                disabled: isChatLoading,
            }),
        });
    }, [
        conversationId,
        profile,
        participant,
        showModalWindow,
        requestCloseModal,
        showToast,
        removeConversationFromState,
        isChatLoading,
    ]);

    useEffect(() => {
        if (!conversationId) {
            window.clearTimeout(leaveTimer.current);
            setIsLeavingChat(false);
        }
    }, [conversationId]);

    useEffect(() => () => window.clearTimeout(leaveTimer.current), []);

    // A chat's history fades in once, right after it has loaded.
    const [isRevealingChat, setIsRevealingChat] = useState(false);

    // Layout effect: the class must be on before the history is first painted.
    useLayoutEffect(() => {
        if (isChatLoading || !conversationId) {
            return;
        }

        setIsRevealingChat(true);
        const timer = window.setTimeout(() => setIsRevealingChat(false), 320);
        return () => window.clearTimeout(timer);
    }, [isChatLoading, conversationId]);

    // Opening a chat from the empty state: keep the empty state underneath
    // while the chat slides in over it, instead of dropping it at once.
    const [isEnteringChat, setIsEnteringChat] = useState(false);
    const previousConversationIdRef = useRef(conversationId);

    // Layout effect: the underlay must be in place in the very first frame
    // of the new chat, or the empty state blinks out before the slide.
    useLayoutEffect(() => {
        const previous = previousConversationIdRef.current;
        previousConversationIdRef.current = conversationId;

        if (!conversationId || previous) {
            return;
        }

        setIsEnteringChat(true);
        const timer = window.setTimeout(() => setIsEnteringChat(false), 360);
        return () => window.clearTimeout(timer);
    }, [conversationId]);

    const closeChat = () => {
        if (isLeavingChat) {
            return;
        }

        setIsLeavingChat(true);
        leaveTimer.current = window.setTimeout(
            () => navigate('/messages'),
            window.matchMedia('(prefers-reduced-motion: reduce)').matches
                ? 0
                : 300,
        );
    };

    if (!profile) {
        return (
            <div className="messages_page">
                <h1 className="messages_title">Messages</h1>
                <div className="messages_empty_state">
                    <p>Log in to open messages.</p>
                    <ActionButton onClick={() => navigate('/auth/login')}>
                        Log in
                    </ActionButton>
                </div>
            </div>
        );
    }

    const blankState = (
        <div className="messages_blank">
            <div className="messages_blank_sheet" aria-hidden="true">
                <NewMessageIllustration className="app-transition" />
            </div>
            <div className="messages_blank_copy">
                <h1>Select a conversation</h1>
                <p className="messages_blank_lead">
                    Choose a chat on the left. Or open a profile and click
                    “Start a conversation”.
                </p>
            </div>
        </div>
    );

    // Message rows are memoized, so they reach the latest handlers and UI
    // state through this ref at event time instead of through props.
    messageUiRef.current = {
        isSelecting,
        messageMenu,
        suppressMessageClickRef,
        scrollIfPinned,
        preventRepeatedClickSelection,
        handleMessageTouchStart,
        handleMessageTouchMove,
        handleMessageTouchEnd,
        clearLongPress,
        handleMessageDoubleClick,
        toggleMessageSelection,
        openMessageMenu,
        handleReplyPreviewClick,
        finishMessageEnter,
        finishMessageLeave,
        profileId: profile?._id,
        reactToMessage: handleReactMessage,
        getActions: (message: any) =>
            getMessageActions({
                message,
                isOwn: message.is_own,
                isChatLoading,
                editingMessage,
                handlers: messageActionHandlers,
            }),
    };

    return (
        <div className="messages_page">
            <SplitLayout
                mobile="slide"
                className="messages_layout"
                open={Boolean(conversationId)}
                leaving={Boolean(isLeavingChat)}
            >
                <SplitLayout.Aside className="messages_sidebar">
                    <div className="messages_sidebar_head">
                        <h1 className="messages_title">Messages</h1>
                        <Popup
                            className="messages_new_trigger"
                            body={[
                                [
                                    {
                                        title: 'New chat',
                                        icon: <MessageIcon />,
                                        onClick: openNewChat,
                                    },
                                    {
                                        title: 'New group',
                                        icon: <PeoplesIcon />,
                                        onClick: openCreateGroup,
                                    },
                                ],
                            ]}
                        >
                            <IconButton label="New chat or group">
                                <PlusIcon />
                            </IconButton>
                        </Popup>
                    </div>
                    <InputField
                        className="messages_sidebar_search"
                        type="search"
                        icon={<SearchIcon />}
                        placeholder="Search"
                        value={conversationFilter}
                        onChange={(event: any) =>
                            setConversationFilter(event.target.value)
                        }
                    />
                    <Tabs
                        variant="pill"
                        className="messages_list_tabs"
                        label="Conversation type"
                        items={listTabs}
                        activeKey={listTab}
                        onChange={setListTab}
                    />
                    {isListLoading ? (
                        <Loading size={32} />
                    ) : visibleConversations.length || peopleToStart.length ? (
                        <ul
                            key={listTab}
                            className="messages_conversation_list"
                        >
                            {visibleConversations.map((item: any) => (
                                <li key={item._id}>
                                    <ConversationRow
                                        item={item}
                                        active={item._id === conversationId}
                                        online={Boolean(
                                            onlineByUserId[
                                                String(item.participant?._id)
                                            ],
                                        )}
                                        typingNames={
                                            typingByConversationId[
                                                String(item._id)
                                            ]
                                                ? typingNamesFor(item._id)
                                                : ''
                                        }
                                    />
                                </li>
                            ))}
                            {peopleToStart.length ? (
                                <li className="messages_people_head">
                                    <span
                                        className="messages_people_rule"
                                        aria-hidden="true"
                                    />
                                    <p>People</p>
                                </li>
                            ) : null}
                            {peopleToStart.map((user: any) => (
                                <li
                                    key={`person-${user._id}`}
                                    className="messages_people_item"
                                >
                                    <UserBadge data={user} />
                                    <button
                                        type="button"
                                        className="messages_people_start app-transition"
                                        disabled={Boolean(startingChatId)}
                                        onClick={() =>
                                            void startChatWith(user._id)
                                        }
                                    >
                                        <MessageIcon />
                                        <span>Start chat</span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <EmptyState
                            key={listTab}
                            size="sm"
                            icon={
                                conversationFilter.trim()
                                    ? SearchIcon
                                    : listTab === 'groups'
                                      ? PeoplesIcon
                                      : MessageIcon
                            }
                            title={
                                conversationFilter.trim()
                                    ? 'Nothing found'
                                    : listTab === 'groups'
                                      ? 'No groups yet'
                                      : 'No conversations yet'
                            }
                            hint={
                                conversationFilter.trim()
                                    ? 'Try a different name.'
                                    : listTab === 'groups'
                                      ? 'Create one with the + button.'
                                      : 'Start one with the + button.'
                            }
                        />
                    )}
                </SplitLayout.Aside>

                <SplitLayout.Main className="messages_chat">
                    {!conversationId ? (
                        blankState
                    ) : (
                        <>
                            <header
                                className={`messages_chat_head${
                                    searchOpen
                                        ? ' messages_chat_head_searching'
                                        : ''
                                }`}
                            >
                                <div
                                    key={conversationId}
                                    className="messages_chat_head_main"
                                >
                                    <IconButton
                                        className="messages_chat_back"
                                        label="Back"
                                        onClick={closeChat}
                                    >
                                        <ArrowLeftIcon />
                                    </IconButton>
                                    {groupChat ? (
                                        <button
                                            type="button"
                                            className="messages_chat_peer messages_group_open app-transition"
                                            onClick={toggleGroupPanel}
                                            aria-label="Group info"
                                        >
                                            <UserAvatar
                                                data={{
                                                    avatar: groupItem?.photo,
                                                }}
                                                size={40}
                                            />
                                            <span className="messages_chat_peer_copy">
                                                <span className="messages_chat_peer_name">
                                                    <span>
                                                        {groupItem?.title ||
                                                            'Group'}
                                                    </span>
                                                </span>
                                                {groupTypingNames ? (
                                                    <span
                                                        key="typing"
                                                        className="messages_chat_peer_status messages_chat_peer_typing"
                                                    >
                                                        <TypingDots />
                                                        <span>
                                                            {groupTypingNames}{' '}
                                                            typing
                                                        </span>
                                                    </span>
                                                ) : (
                                                    <span
                                                        key="stats"
                                                        className="messages_chat_peer_status"
                                                    >
                                                        {groupCount}{' '}
                                                        {groupCount === 1
                                                            ? 'member'
                                                            : 'members'}
                                                        {groupOnline
                                                            ? `, ${groupOnline} online`
                                                            : ''}
                                                    </span>
                                                )}
                                            </span>
                                        </button>
                                    ) : participant ? (
                                        <Link
                                            href={`/users/${participant.nick_name}`}
                                            className="messages_chat_peer app-transition"
                                        >
                                            <UserAvatar
                                                data={participant}
                                                size={40}
                                                online={participantOnline}
                                            />
                                            <span className="messages_chat_peer_copy">
                                                <span className="messages_chat_peer_name">
                                                    <span>
                                                        {participant.nick_name}
                                                    </span>
                                                    {participant.is_verified ? (
                                                        <VerifiedIcon className="messages_conversation_verified verified-icon" />
                                                    ) : null}
                                                </span>
                                                {participantTyping ? (
                                                    <span
                                                        key="typing"
                                                        className="messages_chat_peer_status messages_chat_peer_typing"
                                                    >
                                                        <TypingDots />
                                                        <span>typing</span>
                                                    </span>
                                                ) : participantOnline ? (
                                                    <span
                                                        key="online"
                                                        className="messages_chat_peer_status messages_chat_peer_online"
                                                    >
                                                        Online
                                                    </span>
                                                ) : participantLastSeen ? (
                                                    <span
                                                        key="seen"
                                                        className="messages_chat_peer_status"
                                                    >
                                                        {participantLastSeen}
                                                    </span>
                                                ) : null}
                                            </span>
                                        </Link>
                                    ) : (
                                        <h1 className="messages_title">
                                            Messages
                                        </h1>
                                    )}
                                </div>
                                <div className="messages_chat_head_actions">
                                    <Tooltip text="Search in chat">
                                        <IconButton
                                            label="Search in chat"
                                            disabled={isChatLoading}
                                            onClick={() => setSearchOpen(true)}
                                        >
                                            <SearchIcon />
                                        </IconButton>
                                    </Tooltip>
                                    {groupChat ? (
                                        <Tooltip text="Group info">
                                            <IconButton
                                                label="Group info"
                                                active={groupPanelShown}
                                                aria-pressed={groupPanelShown}
                                                onClick={toggleGroupPanel}
                                            >
                                                <InfoIcon />
                                            </IconButton>
                                        </Tooltip>
                                    ) : null}
                                    <Popup
                                        body={
                                            groupChat
                                                ? [
                                                      [
                                                          {
                                                              title: 'Share',
                                                              icon: (
                                                                  <ShareIcon />
                                                              ),
                                                              onClick: () =>
                                                                  openGroupShareModal(
                                                                      {
                                                                          group: activeConversation,
                                                                          showModalWindow,
                                                                          showToast,
                                                                          onClose:
                                                                              requestCloseModal,
                                                                          onBackToInfo:
                                                                              undefined,
                                                                      },
                                                                  ),
                                                          },
                                                      ],
                                                      [
                                                          {
                                                              title: 'Leave group',
                                                              icon: (
                                                                  <LogoutIcon />
                                                              ),
                                                              type: 'danger',
                                                              onClick:
                                                                  leaveActiveGroup,
                                                          },
                                                          ...(isGroupAdmin
                                                              ? [
                                                                    {
                                                                        title: 'Delete group',
                                                                        icon: (
                                                                            <DeleteIcon />
                                                                        ),
                                                                        type: 'danger',
                                                                        onClick:
                                                                            openDeleteChatModal,
                                                                    },
                                                                ]
                                                              : []),
                                                      ],
                                                  ]
                                                : [
                                                      [
                                                          {
                                                              title: 'Delete chat',
                                                              icon: (
                                                                  <DeleteIcon />
                                                              ),
                                                              type: 'danger',
                                                              onClick:
                                                                  openDeleteChatModal,
                                                          },
                                                      ],
                                                  ]
                                        }
                                    >
                                        <IconButton
                                            label="Chat actions"
                                            disabled={isChatLoading}
                                        >
                                            <ThreeDotsIcon />
                                        </IconButton>
                                    </Popup>
                                </div>
                                <ChatSearchBar
                                    open={searchOpen}
                                    query={searchQuery}
                                    onQueryChange={changeSearchQuery}
                                    total={searchMatchIds.length}
                                    position={
                                        searchIndex >= 0
                                            ? searchMatchIds.length -
                                              searchIndex
                                            : 0
                                    }
                                    searching={isSearchingOlder}
                                    hasMore={hasOlder}
                                    onOlder={goToOlderMatch}
                                    onNewer={goToNewerMatch}
                                    onClose={closeSearch}
                                />
                            </header>

                            <div className="messages_thread">
                                <div className="messages_thread_inner">
                                    <div
                                        className={`messages_list${
                                            isSelecting
                                                ? ' messages_list_selecting'
                                                : ''
                                        }${
                                            messageMenu
                                                ? ' messages_list_menu_open'
                                                : ''
                                        }${
                                            messageMenu?.source === 'touch'
                                                ? ' messages_list_menu_touch'
                                                : ''
                                        }${
                                            isRevealingChat
                                                ? ' messages_list_reveal'
                                                : ''
                                        }`}
                                        ref={listRef}
                                        onScroll={handleListScroll}
                                    >
                                        {isChatLoading ||
                                        messagesConversationIdRef.current !==
                                            conversationId ? null : (
                                            <div
                                                className="messages_list_spacer"
                                                aria-hidden="true"
                                            />
                                        )}
                                        {isChatLoading ||
                                        messagesConversationIdRef.current !==
                                            conversationId ? (
                                            <div className="messages_list_loader">
                                                <Loading size={36} />
                                            </div>
                                        ) : (
                                            messageDayGroups.map(
                                                (
                                                    group: any,
                                                    groupIndex: any,
                                                ) => {
                                                    return (
                                                        <section
                                                            key={group.key}
                                                            id={`messages_day_${group.key}`}
                                                            className="messages_day_group"
                                                        >
                                                            <div
                                                                className="messages_date_divider"
                                                                style={{
                                                                    zIndex:
                                                                        messageDayGroups.length -
                                                                        groupIndex,
                                                                }}
                                                            >
                                                                <button
                                                                    type="button"
                                                                    className="messages_date_label app-transition"
                                                                    onClick={() =>
                                                                        scrollToMessageDay(
                                                                            group.key,
                                                                        )
                                                                    }
                                                                >
                                                                    {
                                                                        group.label
                                                                    }
                                                                </button>
                                                            </div>

                                                            {group.messages.map(
                                                                (
                                                                    message: any,
                                                                    index: number,
                                                                ) => {
                                                                    if (
                                                                        message.system_event
                                                                    ) {
                                                                        return (
                                                                            <p
                                                                                key={
                                                                                    message._id
                                                                                }
                                                                                id={`message_${message._id}`}
                                                                                className="messages_system"
                                                                            >
                                                                                {
                                                                                    message.text
                                                                                }
                                                                            </p>
                                                                        );
                                                                    }

                                                                    const isLeaving =
                                                                        message._id in
                                                                        leavingHeights;
                                                                    if (
                                                                        message.deleted_at &&
                                                                        !isLeaving
                                                                    ) {
                                                                        return null;
                                                                    }

                                                                    const idKey =
                                                                        String(
                                                                            message._id,
                                                                        );
                                                                    const motionKey =
                                                                        String(
                                                                            message.local_key ||
                                                                                message._id,
                                                                        );

                                                                    return (
                                                                        <MessageItem
                                                                            key={
                                                                                motionKey
                                                                            }
                                                                            ui={
                                                                                messageUiRef
                                                                            }
                                                                            message={
                                                                                message
                                                                            }
                                                                            motionKey={
                                                                                motionKey
                                                                            }
                                                                            groupChat={Boolean(
                                                                                groupChat,
                                                                            )}
                                                                            runFirst={
                                                                                !sameRunSender(
                                                                                    group
                                                                                        .messages[
                                                                                        index -
                                                                                            1
                                                                                    ],
                                                                                    message,
                                                                                )
                                                                            }
                                                                            runLast={
                                                                                !sameRunSender(
                                                                                    message,
                                                                                    group
                                                                                        .messages[
                                                                                        index +
                                                                                            1
                                                                                    ],
                                                                                )
                                                                            }
                                                                            leaveHeight={
                                                                                isLeaving
                                                                                    ? leavingHeights[
                                                                                          message
                                                                                              ._id
                                                                                      ]
                                                                                    : undefined
                                                                            }
                                                                            isSelected={
                                                                                isSelecting &&
                                                                                selectionIds.includes(
                                                                                    idKey,
                                                                                )
                                                                            }
                                                                            motion={
                                                                                messageMotion[
                                                                                    motionKey
                                                                                ]
                                                                            }
                                                                            isMenuTarget={
                                                                                messageMenu?.source !==
                                                                                    'touch' &&
                                                                                String(
                                                                                    messageMenu?.messageId,
                                                                                ) ===
                                                                                    idKey
                                                                            }
                                                                            isMenuSource={
                                                                                menuSourceId ===
                                                                                idKey
                                                                            }
                                                                            isSearchCurrent={
                                                                                searchCurrentId ===
                                                                                idKey
                                                                            }
                                                                            replyQuote={resolveReplyQuote(
                                                                                message,
                                                                                messageById,
                                                                            )}
                                                                        />
                                                                    );
                                                                },
                                                            )}
                                                        </section>
                                                    );
                                                },
                                            )
                                        )}
                                    </div>

                                    <JumpToLatestButton
                                        visible={
                                            isAwayFromBottom &&
                                            !isChatLoading &&
                                            messagesConversationIdRef.current ===
                                                conversationId
                                        }
                                        onClick={jumpToBottom}
                                    />

                                    <div
                                        className="messages_composer_dock"
                                        ref={composerDockRef}
                                    >
                                        {isSelecting ? (
                                            <div
                                                className="messages_selection_bar app-transition"
                                                role="status"
                                            >
                                                <button
                                                    type="button"
                                                    className="messages_selection_close app-transition"
                                                    onClick={clearSelection}
                                                    aria-label="Cancel selection"
                                                >
                                                    <CrossIcon />
                                                </button>
                                                <p className="messages_selection_count">
                                                    {selectionIds.length === 1
                                                        ? '1 message selected'
                                                        : `${selectionIds.length} messages selected`}
                                                </p>
                                                <div className="messages_selection_actions">
                                                    <button
                                                        type="button"
                                                        className="messages_selection_action app-transition"
                                                        aria-label="Copy selected messages"
                                                        disabled={
                                                            !selectedMessages.length
                                                        }
                                                        onClick={
                                                            handleCopySelection
                                                        }
                                                    >
                                                        <CopyIcon />
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="messages_selection_action messages_selection_action_danger app-transition"
                                                        aria-label="Delete selected messages"
                                                        disabled={
                                                            !selectedMessages.length ||
                                                            isDeletingSelection
                                                        }
                                                        onClick={
                                                            confirmDeleteSelection
                                                        }
                                                    >
                                                        <DeleteIcon />
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <form
                                                className={`messages_composer${
                                                    replyTo
                                                        ? ' messages_composer_replying'
                                                        : ''
                                                }${
                                                    editingMessage
                                                        ? ' messages_composer_editing'
                                                        : ''
                                                }${isChatLoading ? ' messages_composer_loading' : ''}`}
                                                onSubmit={(event: any) => {
                                                    event.preventDefault();
                                                    handleSend();
                                                }}
                                            >
                                                <div
                                                    className={`messages_composer_context_slot${
                                                        contextOpen
                                                            ? ' messages_composer_context_slot_open'
                                                            : ''
                                                    }`}
                                                >
                                                    <div className="messages_composer_context_clip">
                                                        {contextFrame ? (
                                                            <div
                                                                className={`messages_composer_context${
                                                                    contextFrame.deleted
                                                                        ? ' messages_composer_context_deleted'
                                                                        : ''
                                                                }`}
                                                                onClick={() =>
                                                                    handleReplyPreviewClick(
                                                                        contextFrame.message,
                                                                    )
                                                                }
                                                                role="button"
                                                                tabIndex={
                                                                    contextFrame.deleted
                                                                        ? -1
                                                                        : 0
                                                                }
                                                            >
                                                                <div className="messages_composer_context_body">
                                                                    <span className="messages_composer_context_title">
                                                                        {
                                                                            contextFrame.title
                                                                        }
                                                                    </span>
                                                                    <span className="messages_composer_context_text">
                                                                        {
                                                                            contextFrame.text
                                                                        }
                                                                    </span>
                                                                </div>
                                                                <button
                                                                    type="button"
                                                                    className="messages_composer_reply_close app-transition"
                                                                    onClick={(
                                                                        event: any,
                                                                    ) => {
                                                                        event.stopPropagation();
                                                                        contextFrame.onClose();
                                                                    }}
                                                                    aria-label={
                                                                        contextFrame.closeLabel
                                                                    }
                                                                    disabled={
                                                                        isChatLoading
                                                                    }
                                                                >
                                                                    <CrossIcon />
                                                                </button>
                                                            </div>
                                                        ) : null}
                                                    </div>
                                                </div>
                                                <div className="messages_composer_body">
                                                    <MessageComposerBody
                                                        draftRef={draftRef}
                                                        subscribeDraft={
                                                            subscribeDraft
                                                        }
                                                        setDraft={setDraft}
                                                        composerInputRef={
                                                            composerInputRef
                                                        }
                                                        conversationId={
                                                            conversationId
                                                        }
                                                        typingConversationRef={
                                                            typingConversationRef
                                                        }
                                                        onKeyDown={
                                                            handleComposerKeyDown
                                                        }
                                                        isChatLoading={
                                                            isChatLoading
                                                        }
                                                        isSending={isSending}
                                                        editingMessage={
                                                            editingMessage
                                                        }
                                                        onSend={handleSend}
                                                    />
                                                </div>
                                            </form>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </>
                    )}
                </SplitLayout.Main>
                {groupPanelInline && conversationId ? (
                    <aside
                        className={`messages_group_aside${
                            groupPanelPreferred
                                ? ' messages_group_aside_open'
                                : ''
                        }`}
                        inert={!groupPanelPreferred}
                    >
                        <div className="messages_group_aside_inner">
                            <GroupPanel
                                key={activeConversation?._id}
                                group={activeConversation}
                                profileId={profile._id}
                                onlineByUserId={onlineByUserId}
                                activityAtByUserId={activityAtByUserId}
                                showToast={showToast}
                                showModalWindow={showModalWindow}
                                requestCloseModal={requestCloseModal}
                                onUpdated={applyGroupUpdate}
                                onLeft={removeConversationFromState}
                                onClose={toggleGroupPanel}
                            />
                        </div>
                    </aside>
                ) : null}
                {isLeavingChat || isEnteringChat ? (
                    <div className="messages_blank_underlay" aria-hidden="true">
                        {blankState}
                    </div>
                ) : null}
            </SplitLayout>
            <Drawer
                open={
                    !isWide &&
                    groupDrawerOpen &&
                    isGroupChat(activeConversation)
                }
                onClose={() => setGroupDrawerOpen(false)}
                title="Group info"
                size="small"
                className="messages_group_drawer"
            >
                <GroupPanel
                    key={activeConversation?._id}
                    group={
                        isGroupChat(activeConversation)
                            ? activeConversation
                            : null
                    }
                    profileId={profile._id}
                    onlineByUserId={onlineByUserId}
                    activityAtByUserId={activityAtByUserId}
                    showToast={showToast}
                    showModalWindow={showModalWindow}
                    requestCloseModal={requestCloseModal}
                    onUpdated={applyGroupUpdate}
                    onLeft={(id: string) => {
                        setGroupDrawerOpen(false);
                        removeConversationFromState(id);
                    }}
                />
            </Drawer>
            <MessageContextMenu
                menu={messageMenu}
                isLeaving={(id: any) => leavingIdsRef.current.has(String(id))}
                selecting={isSelecting}
                groupChat={Boolean(groupChat)}
                profileId={profile?._id}
                onReact={handleReactMessage}
                onClose={() => setMessageMenu(null)}
            />
        </div>
    );
};

export const startConversationWithUser = async (
    userId: any,
    navigate: any,
    showToast: any,
) => {
    const result = await createConversation(userId);

    if (!result?.status) {
        showToast?.({
            type: 'error',
            message: result?.message || 'Could not create the conversation',
        });
        return;
    }

    navigate(`/messages/${result.data._id}`);
};

export default MessagesPage;
