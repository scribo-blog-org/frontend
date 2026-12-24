'use client';

import { useContext } from 'react';

import { useNavigate } from '@/navigation';
import { AppContext } from '@/providers/AppProviders';

import RedirectIcon from '../../assets/svg/redirect.svg';
import FilterIcon from '../../assets/svg/filter.svg';
import CommentIcon from '../../assets/svg/comment.svg';
import SupportIcon from '../../assets/svg/support.svg';
import BackupIcon from '../../assets/svg/backup.svg';
import GlobalIcon from '../../assets/svg/global.svg';
import MessageIcon from '../../assets/svg/message.svg';

import ArrowIcon from '../../assets/svg/arrow-left.svg';
import PostIcon from '../../assets/svg/post.svg';
import TagIcon from '../../assets/svg/tag.svg';

import Popup from '../../components/Ui/Popup';
import RoleBadge from '../../components/RoleBadge/index';
import UserBadge from '../../components/UserBadge';
import Highlight from '../../components/Ui/Highlight';
import { Pill } from '../../components/Ui/Panel';
import { kindLabel, statusLabel, statusTone } from '../Support/constants';

const GLYPHS: any = {
    post: PostIcon,
    category: TagIcon,
    comment: CommentIcon,
    support: SupportIcon,
    backup: BackupIcon,
    deploy: GlobalIcon,
    conversation: MessageIcon,
};

export const EntityView = ({ kind, name, deleted = false, title }: any) => {
    const Glyph = GLYPHS[kind];

    return (
        <>
            <Pill
                className={`log_chip${deleted ? ' log_chip_deleted' : ''}`}
                icon={Glyph ? <Glyph /> : null}
                title={title ?? (typeof name === 'string' ? name : undefined)}
            >
                <span className="log_chip_label">
                    <Highlight>{name}</Highlight>
                </span>
            </Pill>
            {deleted ? <Pill tone="danger">deleted</Pill> : null}
        </>
    );
};

export const UserEntity = ({
    id,
    data,
    fallbackNick,
    fallbackAvatar,
    setFilter,
}: any) => {
    const navigate = useNavigate();
    const { showToast } = useContext(AppContext);

    return (
        <Popup
            body={[
                {
                    title: 'Go to profile',
                    onClick: () =>
                        data
                            ? navigate(`/users/${data.nick_name}`)
                            : showToast({
                                  type: 'error',
                                  message: 'User deleted',
                              }),
                    icon: <RedirectIcon />,
                },
                {
                    title: 'All actions by the user',
                    onClick: () => setFilter({ type: 'user', id }),
                    icon: <FilterIcon />,
                },
            ]}
        >
            <span
                className={`log_entity log_entity_user${data ? '' : ' log_entity_deleted'}`}
            >
                <UserBadge
                    data={
                        data ?? {
                            nick_name: fallbackNick || '—',
                            avatar: fallbackAvatar,
                        }
                    }
                    size={22}
                    online={false}
                    asLink={false}
                    hoverCard={false}
                    interactive={Boolean(data)}
                />
                {data ? null : <Pill tone="danger">deleted</Pill>}
            </span>
        </Popup>
    );
};

export const PostEntity = ({ id, data, snapshotTitle, setFilter }: any) => {
    const navigate = useNavigate();
    const { showToast } = useContext(AppContext);

    return (
        <Popup
            body={[
                {
                    title: 'Open post',
                    onClick: () =>
                        data
                            ? navigate(`/posts/${data._id}`)
                            : showToast({
                                  type: 'error',
                                  message: 'Post deleted',
                              }),
                    icon: <RedirectIcon />,
                },
                {
                    title: 'Post history',
                    onClick: () => setFilter({ type: 'post', id }),
                    icon: <FilterIcon />,
                },
            ]}
        >
            <span className="log_entity">
                <EntityView
                    kind="post"
                    name={data?.title ?? snapshotTitle ?? 'Post'}
                    deleted={!data}
                />
            </span>
        </Popup>
    );
};

export const CategoryEntity = ({ snapshot }: any) => (
    <span className="log_entity">
        <EntityView
            kind="category"
            name={snapshot?.name ?? 'Category'}
            deleted
        />
    </span>
);

export const ConversationEntity = ({ id, title, setFilter }: any) => (
    <Popup
        body={[
            {
                title: 'Chat history',
                onClick: () => setFilter({ type: 'conversation', id }),
                icon: <FilterIcon />,
            },
        ]}
    >
        <span className="log_entity">
            <EntityView kind="conversation" name={title ?? 'Chat'} />
        </span>
    </Popup>
);

export const CommentEntity = ({ postId, commentId, text, deleted }: any) => {
    const navigate = useNavigate();

    if (!text) {
        return null;
    }

    const view = (
        <span className="log_entity">
            <EntityView kind="comment" name={`«${text}»`} deleted={deleted} />
        </span>
    );

    if (deleted) {
        return view;
    }

    return (
        <Popup
            body={[
                {
                    title: 'Go to the comment',
                    onClick: () =>
                        navigate(`/posts/${postId}`, {
                            state: { comment: commentId, time: Date.now() },
                        }),
                    icon: <RedirectIcon />,
                },
            ]}
        >
            {view}
        </Popup>
    );
};

export const SupportEntity = ({ id, accessKey, kind, setFilter }: any) => {
    const navigate = useNavigate();
    const { showToast } = useContext(AppContext);

    return (
        <Popup
            body={[
                {
                    title: 'Open request',
                    onClick: () =>
                        accessKey
                            ? navigate(`/support/${accessKey}`)
                            : showToast({
                                  type: 'error',
                                  message: 'Request not found',
                              }),
                    icon: <RedirectIcon />,
                },
                {
                    title: 'Request history',
                    onClick: () => setFilter({ type: 'support_request', id }),
                    icon: <FilterIcon />,
                },
            ]}
        >
            <span className="log_entity">
                <EntityView
                    kind="support"
                    name={kindLabel(kind) || 'Request'}
                />
            </span>
        </Popup>
    );
};

export const SupportStatus = ({ status }: any) =>
    status ? (
        <Pill tone={statusTone(status)}>{statusLabel(status)}</Pill>
    ) : null;

export const GuestEntity = ({ email }: any) => (
    <span className="log_entity log_entity_muted">
        Guest
        {email ? (
            <span>
                · <Highlight>{email}</Highlight>
            </span>
        ) : null}
    </span>
);

export const SystemEntity = () => (
    <span className="log_entity log_entity_muted">System</span>
);

export const TextEntity = ({ children }: any) => (
    <span className="log_entity">
        <EntityView kind="text" name={children} />
    </span>
);

export const BackupEntity = ({ name }: any) => (
    <span className="log_entity log_entity_muted">
        <EntityView kind="backup" name={name} />
    </span>
);

export const DeployEntity = ({ name }: any) => (
    <span className="log_entity log_entity_muted">
        <EntityView kind="deploy" name={name} />
    </span>
);

export const Arrow = () => (
    <ArrowIcon className="log_arrow" aria-hidden="true" />
);

const ROLE_BADGES = ['author', 'moderator', 'admin', 'tech_admin'];

const PLAIN_ROLES: Record<string, string> = { user: 'User' };

export const RoleChip = ({ role, setFilter }: any) => {
    const chip = ROLE_BADGES.includes(role) ? (
        <span className="log_role">
            <RoleBadge user={{ role }} />
        </span>
    ) : (
        <Pill>{PLAIN_ROLES[role] ?? role ?? '—'}</Pill>
    );

    if (!setFilter || !role) {
        return chip;
    }

    return (
        <span
            className="log_entity"
            onClick={() => setFilter({ type: 'role', id: role })}
        >
            {chip}
        </span>
    );
};

export const RoleChange = ({ from, to, setFilter }: any) => (
    <span className="log_role_change">
        {from ? (
            <>
                <RoleChip role={from} setFilter={setFilter} />
                <Arrow />
            </>
        ) : null}
        <RoleChip role={to} setFilter={setFilter} />
    </span>
);

export const StatusChange = ({ from, to }: any) => (
    <span className="log_role_change">
        {from ? (
            <>
                <SupportStatus status={from} />
                <Arrow />
            </>
        ) : null}
        <SupportStatus status={to} />
    </span>
);
