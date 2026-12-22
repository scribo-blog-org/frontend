'use client';

import { Link } from '@/navigation';

import MessageStatus from '../../components/MessageStatus';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import CountBadge from '../../components/Ui/CountBadge';
import VerifiedIcon from '../../assets/svg/verified.svg';

import { canShowPresence, conversationStamp } from './chatPresence';
import { TypingDots, isGroupChat } from './groupChat';

const conversationPreview = (item: any) => {
    const text = String(item?.last_message_text || '').trim();

    if (!text) {
        return 'No messages';
    }

    if (isGroupChat(item)) {
        if (item.last_message_is_own) {
            return `You: ${text}`;
        }
        if (item.last_message_sender_name) {
            return `${item.last_message_sender_name}: ${text}`;
        }
    }

    return text;
};

type ConversationRowProps = {
    item: any;
    active: boolean;
    online: boolean;
    typingNames: string;
};

/** One chat in the list: big avatar, name, time, last message, unread. */
function ConversationRow({
    item,
    active,
    online,
    typingNames,
}: ConversationRowProps) {
    const group = isGroupChat(item);
    const participant = item.participant;
    const name = group
        ? item.title || 'Group'
        : participant?.nick_name || 'User';

    return (
        <Link
            href={`/messages/${item._id}`}
            className={`messages_conversation_item app-transition${
                active ? ' messages_conversation_item_active' : ''
            }`}
        >
            <UserAvatar
                data={group ? { avatar: item.photo, title: name } : participant}
                size={40}
                online={!group && online && canShowPresence(participant)}
            />
            <span className="messages_conversation_copy">
                <span className="messages_conversation_top">
                    <span className="messages_conversation_name">{name}</span>
                    {!group && participant?.is_verified ? (
                        <VerifiedIcon className="messages_conversation_verified verified-icon" />
                    ) : null}
                    {item.last_message_at ? (
                        <span className="messages_conversation_time">
                            {conversationStamp(item.last_message_at)}
                        </span>
                    ) : null}
                </span>
                <span className="messages_conversation_row">
                    {typingNames ? (
                        <span className="messages_conversation_preview messages_conversation_typing">
                            <TypingDots />
                            <span className="messages_conversation_typing_names">
                                {group ? typingNames : 'typing'}
                            </span>
                        </span>
                    ) : (
                        <span className="messages_conversation_preview">
                            {conversationPreview(item)}
                        </span>
                    )}
                    {item.unread > 0 ? (
                        <CountBadge
                            value={item.unread}
                            className="messages_conversation_unread"
                        />
                    ) : item.last_message_is_own ? (
                        <span className="messages_conversation_meta">
                            <MessageStatus
                                status={item.last_message_status || 'sent'}
                            />
                        </span>
                    ) : null}
                </span>
            </span>
        </Link>
    );
}

export default ConversationRow;
