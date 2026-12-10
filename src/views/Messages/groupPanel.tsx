'use client';

import { useEffect, useMemo, useState } from 'react';

import { Link } from '@/navigation';

import {
    addGroupMember,
    removeGroupMember,
    updateGroup,
    updateGroupMemberRole,
} from '../../api/chat.api';
import { ModalFooter, MultiSelect } from '../../components/Ui';
import ActionButton from '../../components/Ui/ActionButton';
import DangerButton from '../../components/Ui/DangerButton';
import DropFile from '../../components/Ui/DropFile';
import InputField from '../../components/Ui/InputField';
import Popup from '../../components/Ui/Popup';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import Tooltip from '../../components/Ui/Tooltip';
import { useOverlayPresence } from '../../components/Ui/useOverlayEnter';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import { absoluteUrl } from '../../seo/site';
import { pluralize } from '../../utils/format';

import CrossIcon from '../../assets/svg/cross-icon.svg';
import EditIcon from '../../assets/svg/edit.svg';
import LinkIcon from '../../assets/svg/link-icon.svg';
import LogoutIcon from '../../assets/svg/logout.svg';
import NewUserIcon from '../../assets/svg/new-user.svg';
import ThreeDotsIcon from '../../assets/svg/three-dots.svg';
import VerifiedIcon from '../../assets/svg/verified.svg';

import {
    PresenceAvatar,
    canShowPresence,
    lastSeenLabel,
    useMinuteTick,
} from './chatPresence';
import { useUserSearchOptions } from './newChat';

export function useMediaQuery(query: string) {
    const [matches, setMatches] = useState(false);

    useEffect(() => {
        const media = window.matchMedia(query);
        const update = () => setMatches(media.matches);

        update();
        media.addEventListener('change', update);
        return () => media.removeEventListener('change', update);
    }, [query]);

    return matches;
}

const failToast = (showToast: any, result: any, fallback: string) =>
    showToast?.({ type: 'error', message: result?.message || fallback });

function LeaveGroupActions({
    group,
    profileId,
    requestCloseModal,
    showToast,
    onLeft,
}: any) {
    const [isLeaving, setIsLeaving] = useState(false);

    const leave = async () => {
        setIsLeaving(true);
        let result;
        try {
            result = await removeGroupMember(group._id, profileId);
        } finally {
            setIsLeaving(false);
        }
        if (!result?.status) {
            failToast(showToast, result, 'Could not leave the group');
            return;
        }
        requestCloseModal();
        onLeft(group._id);
    };

    return (
        <>
            <span />
            <div className="modal_window_body_footer_actions">
                <ActionButton onClick={requestCloseModal} disabled={isLeaving}>
                    Cancel
                </ActionButton>
                <DangerButton
                    isLoading={isLeaving}
                    onClick={() => void leave()}
                >
                    Leave
                </DangerButton>
            </div>
        </>
    );
}

export function confirmLeaveGroup({
    group,
    profileId,
    showModalWindow,
    requestCloseModal,
    showToast,
    onLeft,
}: any) {
    showModalWindow?.({
        title: 'Leave this group?',
        subtitle: group?.title || 'Group',
        icon: <LogoutIcon />,
        size: 'small',
        showCloseButton: false,
        closeFunc: () => {},
        content: (
            <p className="messages_modal_text">
                You will stop receiving messages from it.
            </p>
        ),
        footer: (
            <LeaveGroupActions
                group={group}
                profileId={profileId}
                requestCloseModal={requestCloseModal}
                showToast={showToast}
                onLeft={onLeft}
            />
        ),
    });
}

const imageDropProps = {
    dropFileType: 'image/*',
    fileTypes: 'SVG, PNG, JPEG, JPG, and others',
};

/** Group editor: photo, title and description. */
export function GroupEditForm({ group, showToast, onClose, onSaved }: any) {
    const [name, setName] = useState(group?.title || '');
    const [description, setDescription] = useState(group?.description || '');
    const [photo, setPhoto] = useState<any>(null);
    const [removePhoto, setRemovePhoto] = useState(false);
    const [isSaving, setIsSaving] = useState(false);

    const save = async () => {
        if (isSaving) {
            return;
        }
        setIsSaving(true);
        let result;
        try {
            result = await updateGroup(
                group._id,
                {
                    name: name.trim(),
                    description: description.trim(),
                    removePhoto: removePhoto && !(photo instanceof File),
                },
                photo instanceof File ? photo : null,
            );
        } finally {
            setIsSaving(false);
        }
        if (!result?.status) {
            failToast(showToast, result, 'Could not update the group');
            return;
        }
        onSaved(result.data);
        showToast?.({ type: 'success', message: 'Group updated' });
        onClose();
    };

    return (
        <div className="messages_group_form messages_modal_body">
            <div className="messages_panel_fields">
                <DropFile
                    value={
                        photo instanceof File
                            ? photo
                            : removePhoto
                              ? null
                              : group?.photo
                    }
                    previewUrl={removePhoto ? null : group?.photo}
                    setValue={(file: any) => {
                        setPhoto(file instanceof File ? file : null);
                        setRemovePhoto(!(file instanceof File));
                    }}
                    onRemove={() => {
                        setPhoto(null);
                        setRemovePhoto(true);
                    }}
                    disabled={isSaving}
                    {...imageDropProps}
                />
                <InputField
                    value={name}
                    placeholder="Group name"
                    disabled={isSaving}
                    length={FIELD_LIMITS.groupName.max}
                    onChange={(event: any) => setName(event.target.value)}
                />
                <InputField
                    value={description}
                    placeholder="Description (optional)"
                    isMultiline
                    multilineRows={3}
                    disabled={isSaving}
                    length={FIELD_LIMITS.groupDescription.max}
                    onChange={(event: any) =>
                        setDescription(event.target.value)
                    }
                />
            </div>
            <ModalFooter>
                <ActionButton onClick={onClose} disabled={isSaving}>
                    Cancel
                </ActionButton>
                <PrimaryButton
                    isLoading={isSaving}
                    disabled={name.trim().length < FIELD_LIMITS.groupName.min}
                    onClick={() => void save()}
                >
                    Save
                </PrimaryButton>
            </ModalFooter>
        </div>
    );
}

const roleRank = (member: any, profileId: string, online: boolean) => {
    if (member.role === 'admin') return 0;
    if (String(member._id) === String(profileId)) return 1;
    return online ? 2 : 3;
};

type GroupPanelProps = {
    group: any;
    profileId: string;
    onlineByUserId: Record<string, boolean>;
    activityAtByUserId: Record<string, any>;
    showToast: any;
    showModalWindow: any;
    requestCloseModal: any;
    onUpdated: (detail: any) => void;
    onLeft: (id: string) => void;
    onClose?: () => void;
};

/**
 * Right-hand group panel: photo, title, description, invite link, members
 * (roles, online, last seen), adding/removing people, editing and leaving.
 */
export function GroupPanel({
    group,
    profileId,
    onlineByUserId,
    activityAtByUserId,
    showToast,
    showModalWindow,
    requestCloseModal,
    onUpdated,
    onLeft,
    onClose,
}: GroupPanelProps) {
    useMinuteTick();
    const [isAdding, setIsAdding] = useState(false);
    const addPresence = useOverlayPresence(isAdding);
    const [picked, setPicked] = useState<string[]>([]);
    const [isSavingMembers, setIsSavingMembers] = useState(false);
    const [busyIds, setBusyIds] = useState<string[]>([]);
    const isAdmin = group?.my_role === 'admin';
    const rawMembers = group?.members;
    const members = useMemo(
        () => (Array.isArray(rawMembers) ? rawMembers : []),
        [rawMembers],
    );
    const memberIds = useMemo(
        () => members.map((member: any) => String(member._id)),
        [members],
    );
    const search = useUserSearchOptions({
        excludeIds: [profileId, ...memberIds],
    });

    const sortedMembers = useMemo(() => {
        const activity = (member: any) =>
            new Date(
                activityAtByUserId[String(member._id)] ||
                    member.last_activity_at ||
                    0,
            ).getTime();

        return [...members].sort((a: any, b: any) => {
            const rank =
                roleRank(a, profileId, Boolean(onlineByUserId[String(a._id)])) -
                roleRank(b, profileId, Boolean(onlineByUserId[String(b._id)]));
            return rank || activity(b) - activity(a);
        });
    }, [members, profileId, onlineByUserId, activityAtByUserId]);

    if (!group) {
        return null;
    }

    const setBusy = (userId: string, busy: boolean) =>
        setBusyIds((current) =>
            busy ? [...current, userId] : current.filter((id) => id !== userId),
        );

    const copyInvite = async () => {
        try {
            await navigator.clipboard.writeText(
                absoluteUrl(`/messages/${group._id}`),
            );
            showToast?.({ type: 'success', message: 'Invite link copied' });
        } catch {
            showToast?.({ type: 'error', message: 'Could not copy the link' });
        }
    };

    const openEditor = () =>
        showModalWindow?.({
            title: 'Edit group',
            subtitle: 'Photo, name and description',
            icon: <EditIcon />,
            size: 'small',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <GroupEditForm
                    group={group}
                    showToast={showToast}
                    onClose={requestCloseModal}
                    onSaved={onUpdated}
                />
            ),
        });

    const addMembers = async () => {
        if (!picked.length || isSavingMembers) {
            return;
        }

        setIsSavingMembers(true);
        let latest = null;
        const failed: string[] = [];
        try {
            for (const userId of picked) {
                const result = await addGroupMember(group._id, userId);
                if (result?.status) {
                    latest = result.data;
                } else {
                    failed.push(userId);
                    failToast(showToast, result, 'Could not add this person');
                }
            }
        } finally {
            setIsSavingMembers(false);
        }

        if (latest) {
            onUpdated(latest);
        }
        setPicked(failed);
        if (!failed.length) {
            setIsAdding(false);
        }
    };

    const removeMember = async (userId: string) => {
        setBusy(userId, true);
        const result = await removeGroupMember(group._id, userId);
        setBusy(userId, false);
        if (!result?.status) {
            failToast(showToast, result, 'Could not remove this person');
            return;
        }
        onUpdated(result.data);
    };

    const changeRole = async (userId: string, role: string) => {
        setBusy(userId, true);
        const result = await updateGroupMemberRole(group._id, userId, role);
        setBusy(userId, false);
        if (!result?.status) {
            failToast(showToast, result, 'Could not change the role');
            return;
        }
        onUpdated(result.data);
    };

    const leave = () =>
        confirmLeaveGroup({
            group,
            profileId,
            showModalWindow,
            requestCloseModal,
            showToast,
            onLeft,
        });

    return (
        <div className="messages_group_panel">
            <div className="messages_group_panel_tools">
                <Tooltip text="Edit group">
                    <button
                        type="button"
                        className="messages_icon_button app-transition"
                        aria-label="Edit group"
                        onClick={openEditor}
                    >
                        <EditIcon />
                    </button>
                </Tooltip>
                {onClose ? (
                    <button
                        type="button"
                        className="messages_icon_button app-transition"
                        aria-label="Close group info"
                        onClick={onClose}
                    >
                        <CrossIcon />
                    </button>
                ) : null}
            </div>

            <div className="messages_group_panel_hero">
                <PresenceAvatar size="xl" src={group.photo} />
                <p className="messages_group_panel_title">
                    {group.title || 'Group'}
                </p>
                {group.description ? (
                    <p className="messages_group_panel_description">
                        {group.description}
                    </p>
                ) : null}
                <ActionButton
                    className="messages_group_panel_invite"
                    onClick={() => void copyInvite()}
                >
                    <LinkIcon />
                    Copy invite link
                </ActionButton>
            </div>

            <div className="messages_group_panel_members">
                <div className="messages_group_panel_members_head">
                    <p>
                        {members.length}{' '}
                        {pluralize(members.length, 'member', 'members')}
                    </p>
                    <Tooltip text={isAdding ? 'Close' : 'Add members'}>
                        <button
                            type="button"
                            className={`messages_icon_button app-transition${
                                isAdding ? ' messages_icon_button_active' : ''
                            }`}
                            aria-label="Add members"
                            aria-expanded={isAdding}
                            onClick={() => {
                                setIsAdding((current) => !current);
                                setPicked([]);
                            }}
                        >
                            <NewUserIcon />
                        </button>
                    </Tooltip>
                </div>

                <div
                    className={`messages_group_panel_add${
                        isAdding ? ' messages_group_panel_add_open' : ''
                    }`}
                    aria-hidden={!isAdding}
                >
                    <div className="messages_group_panel_add_clip">
                        {addPresence.mounted ? (
                            <div className="messages_group_panel_add_body">
                                <MultiSelect
                                    inline
                                    external
                                    autoFocus
                                    placeholder="Add people"
                                    options={search.options}
                                    value={picked}
                                    loading={search.loading}
                                    emptyLabel={search.emptyLabel}
                                    disabled={isSavingMembers}
                                    onSearch={search.onSearch}
                                    onChange={(next) => setPicked(next)}
                                />
                                <div className="messages_group_panel_add_actions">
                                    <ActionButton
                                        size="sm"
                                        disabled={isSavingMembers}
                                        onClick={() => {
                                            setIsAdding(false);
                                            setPicked([]);
                                        }}
                                    >
                                        Cancel
                                    </ActionButton>
                                    <PrimaryButton
                                        size="sm"
                                        isLoading={isSavingMembers}
                                        disabled={!picked.length}
                                        onClick={() => void addMembers()}
                                    >
                                        Add
                                    </PrimaryButton>
                                </div>
                            </div>
                        ) : null}
                    </div>
                </div>

                <ul className="messages_group_panel_list">
                    {sortedMembers.map((member: any) => {
                        const id = String(member._id);
                        const isSelf = id === String(profileId);
                        const showPresence = canShowPresence(member) || isSelf;
                        const online =
                            showPresence && Boolean(onlineByUserId[id]);
                        const lastSeen =
                            activityAtByUserId[id] || member.last_activity_at;
                        const status = [
                            isSelf ? 'You' : null,
                            member.role === 'admin' ? 'Administrator' : null,
                        ]
                            .filter(Boolean)
                            .join(' · ');
                        const busy = busyIds.includes(id);

                        return (
                            <li
                                key={id}
                                className={`messages_group_panel_member${
                                    busy
                                        ? ' messages_group_panel_member_busy'
                                        : ''
                                }`}
                            >
                                <Link
                                    href={`/users/${member.nick_name}`}
                                    className="messages_group_panel_member_link app-transition"
                                >
                                    <PresenceAvatar
                                        src={member.avatar}
                                        online={online}
                                    />
                                    <span className="messages_group_panel_member_copy">
                                        <span className="messages_group_panel_member_name">
                                            <span>
                                                {member.nick_name || 'User'}
                                            </span>
                                            {member.is_verified ? (
                                                <VerifiedIcon className="messages_conversation_verified verified-icon" />
                                            ) : null}
                                        </span>
                                        <span className="messages_group_panel_member_status">
                                            {status ||
                                                (online
                                                    ? 'Online'
                                                    : showPresence && lastSeen
                                                      ? lastSeenLabel(lastSeen)
                                                      : 'Participant')}
                                        </span>
                                    </span>
                                </Link>
                                {isAdmin && !isSelf ? (
                                    <Popup
                                        body={
                                            busy
                                                ? []
                                                : [
                                                      [
                                                          {
                                                              title:
                                                                  member.role ===
                                                                  'admin'
                                                                      ? 'Make participant'
                                                                      : 'Make administrator',
                                                              onClick: () =>
                                                                  void changeRole(
                                                                      id,
                                                                      member.role ===
                                                                          'admin'
                                                                          ? 'member'
                                                                          : 'admin',
                                                                  ),
                                                          },
                                                          {
                                                              title: 'Remove from group',
                                                              type: 'danger',
                                                              onClick: () =>
                                                                  void removeMember(
                                                                      id,
                                                                  ),
                                                          },
                                                      ],
                                                  ]
                                        }
                                    >
                                        <button
                                            type="button"
                                            disabled={busy}
                                            className="messages_group_member_menu app-transition"
                                            aria-label="Member actions"
                                        >
                                            <ThreeDotsIcon />
                                        </button>
                                    </Popup>
                                ) : null}
                            </li>
                        );
                    })}
                </ul>
            </div>

            <DangerButton
                className="messages_group_panel_leave"
                onClick={leave}
            >
                <LogoutIcon />
                Leave group
            </DangerButton>
        </div>
    );
}
