'use client';

import { useContext, useEffect, useState } from 'react';
import { useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { getConversations, sendMessage } from '../../api/chat.api';
import Loading from '../Ui/Loading';
import {
    ActionButton,
    CopyButton,
    EmptyState,
    IconButton,
    InputField,
    ModalFooter,
    Panel,
    PanelRow,
    PrimaryButton,
} from '../Ui';
import UserAvatar from '../UserBadge/UserAvatar';
import { absoluteUrl } from '../../seo/site';
import { canUseNativeShare, sharePostNative } from '../../utils/share';

import ArrowLeftIcon from '../../assets/svg/arrow-left.svg';
import MessageIcon from '../../assets/svg/message.svg';
import CheckIcon from '../../assets/svg/tick.svg';
import ShareIcon from '../../assets/svg/share.svg';

import './SharePostModal.scss';

const chatTitle = (item: any) =>
    item.kind === 'group'
        ? item.title || 'Group'
        : item.participant?.nick_name || 'User';

const SharePostModal = ({
    postId,
    postTitle,
    sharePath,
    linkLabel = 'Link to the post',
    excludeConversationId,
    sentLabel = 'Post sent to the chat',
    failLabel = 'Could not send the post',
    loginHint = 'Log in to send this post as a direct message.',
    showToast,
    requestCloseModal,
    onBack,
}: any) => {
    const { profile } = useContext(AppContext);
    const navigate = useNavigate();
    const [conversations, setConversations] = useState<any[]>([]);
    const [isLoadingChats, setIsLoadingChats] = useState<any>(Boolean(profile));
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [isSending, setIsSending] = useState<boolean>(false);
    const [isSharing, setIsSharing] = useState<any>(false);
    const shareUrl = absoluteUrl(sharePath || `/posts/${postId}`);
    const chats = conversations.filter(
        (item) => String(item._id) !== String(excludeConversationId || ''),
    );
    const nativeShareAvailable = canUseNativeShare();

    useEffect(() => {
        if (!profile) {
            setIsLoadingChats(false);
            return;
        }

        let cancelled = false;

        getConversations().then((result: any) => {
            if (cancelled) {
                return;
            }

            setConversations(result?.status ? result.data || [] : []);
            setIsLoadingChats(false);
        });

        return () => {
            cancelled = true;
        };
    }, [profile]);

    const handleNativeShare = async () => {
        if (isSharing) return;
        setIsSharing(true);
        try {
            await sharePostNative({ title: postTitle, url: shareUrl });
        } catch (error: any) {
            if (error?.name === 'AbortError') {
                return;
            }

            console.error(error);
            showToast?.({
                message: 'Could not open the Share menu',
                type: 'error',
            });
        } finally {
            setIsSharing(false);
        }
    };

    const toggleChat = (id: string) =>
        setSelectedIds((current) =>
            current.includes(id)
                ? current.filter((item) => item !== id)
                : [...current, id],
        );

    const handleSend = async () => {
        if (!profile || isSending || !selectedIds.length) {
            return;
        }

        setIsSending(true);

        const sentTo: string[] = [];
        let lastMessage: string | undefined;

        try {
            for (const id of selectedIds) {
                const result: any = await sendMessage(id, { text: shareUrl });

                if (result?.status) {
                    sentTo.push(id);
                } else {
                    lastMessage = result?.message;
                }
            }
        } finally {
            setIsSending(false);
        }

        if (!sentTo.length) {
            showToast?.({ type: 'error', message: lastMessage || failLabel });
            return;
        }

        if (sentTo.length < selectedIds.length) {
            showToast?.({
                type: 'error',
                message: `Sent to ${sentTo.length} of ${selectedIds.length} chats`,
            });
        } else {
            showToast?.({
                type: 'success',
                message:
                    sentTo.length === 1
                        ? sentLabel
                        : `Sent to ${sentTo.length} chats`,
            });
        }

        requestCloseModal?.();

        if (selectedIds.length === 1) {
            navigate(`/messages/${sentTo[0]}`);
        }
    };

    const canSend = Boolean(profile) && chats.length > 0;

    return (
        <div className="share_post_modal">
            {onBack ? (
                <IconButton
                    size="sm"
                    label="Back"
                    className="share_post_modal_back"
                    disabled={isSending}
                    onClick={onBack}
                >
                    <ArrowLeftIcon />
                </IconButton>
            ) : null}

            <div className="share_post_modal_link_row">
                <InputField
                    className="share_post_modal_link"
                    type="text"
                    readOnly
                    length={1000}
                    value={shareUrl}
                    aria-label={linkLabel}
                    onClick={(event: any) => event.target.select()}
                />
                <CopyButton
                    text={shareUrl}
                    disabled={isSending}
                    onError={() =>
                        showToast?.({
                            message: 'Could not copy the link',
                            type: 'error',
                        })
                    }
                />
            </div>

            <div className="share_post_modal_group">
                <p className="share_post_modal_label">Send to chat</p>

                {!profile ? (
                    <Panel>
                        <PanelRow
                            title="Log in to send"
                            description={loginHint}
                            trailing={
                                <ActionButton
                                    size="sm"
                                    onClick={() => {
                                        requestCloseModal?.();
                                        navigate('/auth/login');
                                    }}
                                >
                                    Log in
                                </ActionButton>
                            }
                        />
                    </Panel>
                ) : isLoadingChats ? (
                    <div className="share_post_modal_loader share_post_modal_area">
                        <Loading size={24} />
                    </div>
                ) : chats.length ? (
                    <div
                        className="share_post_modal_chats share_post_modal_area"
                        role="group"
                    >
                        <Panel>
                            {chats.map((item: any) => {
                                const id = String(item._id);
                                const selected = selectedIds.includes(id);

                                return (
                                    <PanelRow
                                        key={id}
                                        pressed={selected}
                                        disabled={isSending}
                                        onClick={() => toggleChat(id)}
                                        title={
                                            <span className="share_post_modal_chat">
                                                <UserAvatar
                                                    data={
                                                        item.kind === 'group'
                                                            ? {
                                                                  avatar: item.photo,
                                                                  title: chatTitle(
                                                                      item,
                                                                  ),
                                                              }
                                                            : item.participant
                                                    }
                                                    size={36}
                                                />
                                                <span className="share_post_modal_chat_name">
                                                    {chatTitle(item)}
                                                </span>
                                            </span>
                                        }
                                        trailing={
                                            <span
                                                className={`share_post_modal_check${
                                                    selected
                                                        ? ' share_post_modal_check_active'
                                                        : ''
                                                }`}
                                            >
                                                <CheckIcon />
                                            </span>
                                        }
                                    />
                                );
                            })}
                        </Panel>
                    </div>
                ) : (
                    <EmptyState
                        size="sm"
                        className="share_post_modal_empty share_post_modal_area"
                        icon={MessageIcon}
                        title={
                            conversations.length
                                ? 'No other chats'
                                : 'No chats yet'
                        }
                        hint={
                            conversations.length
                                ? 'There are no other chats to send this to.'
                                : 'Write to someone from their profile and the conversation will show up here.'
                        }
                    />
                )}
            </div>

            {canSend || nativeShareAvailable ? (
                <ModalFooter>
                    {nativeShareAvailable ? (
                        <ActionButton
                            isLoading={isSharing}
                            disabled={isSending}
                            onClick={handleNativeShare}
                        >
                            <ShareIcon />
                            Share via…
                        </ActionButton>
                    ) : null}
                    {canSend ? (
                        <PrimaryButton
                            isLoading={isSending}
                            disabled={!selectedIds.length}
                            onClick={handleSend}
                        >
                            {selectedIds.length > 1
                                ? `Send to ${selectedIds.length}`
                                : 'Send'}
                        </PrimaryButton>
                    ) : null}
                </ModalFooter>
            ) : null}
        </div>
    );
};

export default SharePostModal;
