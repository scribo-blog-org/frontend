'use client';

import { useEffect, useState } from 'react';

import { Link } from '@/navigation';

import { exportConversation, getConversation } from '../../api/chat.api';
import MediaViewer from '../../components/MediaViewer';
import { IconButton, MetaGrid } from '../../components/Ui';
import ActionButton from '../../components/Ui/ActionButton';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import { chatExportName } from '../../utils/chatExport';
import { saveFile } from '../../utils/download';
import { mediaUrl } from '../../utils/image';

import CrossIcon from '../../assets/svg/cross-icon.svg';
import DownloadIcon from '../../assets/svg/document-download.svg';
import VerifiedIcon from '../../assets/svg/verified.svg';

// Sending and receiving come in bursts: count once they settle.
const RECOUNT_DELAY_MS = 600;

const createdLabel = (value: any) => {
    const date = new Date(value ?? NaN);

    return Number.isNaN(date.getTime())
        ? null
        : date.toLocaleDateString('en-US', {
              month: 'long',
              day: 'numeric',
              year: 'numeric',
          });
};

/** Photo of a chat or a person; a click opens it in the media viewer. */
export function ChatPhoto({ data, online = false, label }: any) {
    const [isOpen, setIsOpen] = useState(false);
    const src = mediaUrl(data?.avatar);
    const avatar = <UserAvatar data={data} size={80} online={online} />;

    if (!src) {
        return avatar;
    }

    return (
        <>
            <button
                type="button"
                className="messages_info_panel_photo"
                aria-label={label}
                onClick={() => setIsOpen(true)}
            >
                {avatar}
            </button>
            {isOpen ? (
                <MediaViewer
                    items={[{ type: 'image', src }]}
                    onClose={() => setIsOpen(false)}
                />
            ) : null}
        </>
    );
}

type ChatStatsProps = {
    conversation: any;
    /** Changes with the messages on screen; the total is then counted again. */
    revision: string;
    /** The panel is on screen. A closed one does not ask the server. */
    active: boolean;
};

/** Total of messages and the creation date, for groups and direct chats. */
export function ChatStats({ conversation, revision, active }: ChatStatsProps) {
    const id = conversation._id;
    const [counted, setCounted] = useState<number | null>(null);

    useEffect(() => {
        if (!active) {
            return;
        }

        let cancelled = false;
        const timer = window.setTimeout(async () => {
            const result = await getConversation(id);

            if (!cancelled && result?.status) {
                setCounted(result.data.messages_count);
            }
        }, RECOUNT_DELAY_MS);

        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [id, revision, active]);

    const count = counted ?? conversation.messages_count;

    return (
        <MetaGrid
            items={[
                {
                    label: 'Messages',
                    value: count?.toLocaleString('en-US'),
                },
                {
                    label: 'Created',
                    value: createdLabel(conversation.created_at),
                },
            ]}
        />
    );
}

/** Saves the whole chat as a JSON file. */
export function ExportChatButton({ conversation, showToast }: any) {
    const [isExporting, setIsExporting] = useState(false);

    const run = async () => {
        if (isExporting) {
            return;
        }

        setIsExporting(true);
        let result;
        try {
            result = await exportConversation(conversation._id);
        } catch {
            result = null;
        } finally {
            setIsExporting(false);
        }

        if (!result?.status) {
            showToast?.({
                type: 'error',
                message: result?.message || 'Could not export the chat',
            });
            return;
        }

        saveFile(
            new Blob([JSON.stringify(result.data, null, 2)], {
                type: 'application/json',
            }),
            chatExportName(
                conversation.kind === 'group'
                    ? conversation.title
                    : conversation.participant?.nick_name,
                new Date(),
            ),
        );
    };

    return (
        <ActionButton
            className="messages_info_panel_button"
            isLoading={isExporting}
            onClick={() => void run()}
        >
            <DownloadIcon />
            Export chat
        </ActionButton>
    );
}

type DirectPanelProps = {
    conversation: any;
    online: boolean;
    lastSeen: string;
    revision: string;
    active: boolean;
    showToast: any;
    onClose?: () => void;
};

/** Info of a direct chat: the person, the totals and the export. */
export function DirectPanel({
    conversation,
    online,
    lastSeen,
    revision,
    active,
    showToast,
    onClose,
}: DirectPanelProps) {
    const person = conversation?.participant;

    if (!person) {
        return null;
    }

    const status = online ? 'Online' : lastSeen;

    return (
        <div className="messages_info_panel">
            {onClose ? (
                <div className="messages_info_panel_tools">
                    <IconButton label="Close chat info" onClick={onClose}>
                        <CrossIcon />
                    </IconButton>
                </div>
            ) : null}

            <div className="messages_info_panel_hero">
                <ChatPhoto
                    data={person}
                    online={online}
                    label="Open profile photo"
                />
                <Link
                    href={`/users/${person.nick_name}`}
                    className="messages_info_panel_title messages_info_panel_title_link"
                >
                    {person.nick_name}
                    {person.is_verified ? (
                        <VerifiedIcon className="messages_conversation_verified verified-icon" />
                    ) : null}
                </Link>
                {status ? (
                    <p className="messages_info_panel_description">{status}</p>
                ) : null}
            </div>

            <div className="messages_info_panel_details">
                <ChatStats
                    conversation={conversation}
                    revision={revision}
                    active={active}
                />
                <ExportChatButton
                    conversation={conversation}
                    showToast={showToast}
                />
            </div>
        </div>
    );
}
