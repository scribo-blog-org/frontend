'use client';

import { useMemo, useState } from 'react';

import {
    addGroupMember,
    removeGroupMember,
    updateGroup,
    updateGroupMemberRole,
} from '../../api/chat.api';
import UserBadge from '../../components/UserBadge';
import { CopyButton, IconButton, ModalFooter } from '../../components/Ui';
import ActionButton from '../../components/Ui/ActionButton';
import DangerButton from '../../components/Ui/DangerButton';
import DropFile from '../../components/Ui/DropFile';
import InputField from '../../components/Ui/InputField';
import Popup from '../../components/Ui/Popup';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import Tooltip from '../../components/Ui/Tooltip';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import { absoluteUrl } from '../../seo/site';
import { pluralize } from '../../utils/format';

import CrossIcon from '../../assets/svg/cross-icon.svg';
import EditIcon from '../../assets/svg/edit.svg';
import LogoutIcon from '../../assets/svg/logout.svg';
import NewUserIcon from '../../assets/svg/new-user.svg';
import ThreeDotsIcon from '../../assets/svg/three-dots.svg';

import { canShowPresence, lastSeenLabel, useMinuteTick } from './chatPresence';
import { ChatPhoto, ChatStats, ExportChatButton } from './chatInfo';
import { PeoplePicker } from './peoplePicker';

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
                    isActive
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

/** "Add members": the same picker as in a new group, without members. */
export function AddMembersForm({
    group,
    profileId,
    chatPeople,
    followIds,
    showToast,
    onClose,
    onUpdated,
}: any) {
    const [picked, setPicked] = useState<any[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const [memberIds, setMemberIds] = useState<string[]>(() =>
        (group?.members || []).map((member: any) => String(member._id)),
    );

    const add = async () => {
        if (!picked.length || isSaving) {
            return;
        }

        setIsSaving(true);
        let latest: any = null;
        let failure: any = null;
        const failed: any[] = [];
        try {
            for (const user of picked) {
                const result = await addGroupMember(group._id, user._id);
                if (result?.status) {
                    latest = result.data;
                } else {
                    failed.push(user);
                    failure = result;
                }
            }
        } finally {
            setIsSaving(false);
        }

        if (latest) {
            onUpdated(latest);
            setMemberIds(
                latest.members.map((member: any) => String(member._id)),
            );
        }

        if (failed.length) {
            setPicked(failed);
            failToast(
                showToast,
                failure,
                failed.length === 1
                    ? `Could not add ${failed[0].nick_name}`
                    : `Could not add ${failed.length} people`,
            );
            return;
        }

        onClose();
    };

    return (
        <div className="messages_group_step">
            <PeoplePicker
                profileId={profileId}
                picked={picked}
                onChange={setPicked}
                chatPeople={chatPeople}
                followIds={followIds}
                memberIds={memberIds}
                disabled={isSaving}
            />
            <ModalFooter
                hint={picked.length ? `${picked.length} selected` : null}
            >
                <ActionButton onClick={onClose} disabled={isSaving}>
                    Cancel
                </ActionButton>
                <PrimaryButton
                    isLoading={isSaving}
                    disabled={!picked.length}
                    onClick={() => void add()}
                >
                    Add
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
    chatPeople: any[];
    followIds: string[];
    /** See ChatStats. */
    revision: string;
    active: boolean;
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
    chatPeople,
    followIds,
    revision,
    active,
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
    const [busyIds, setBusyIds] = useState<string[]>([]);
    const isAdmin = group?.my_role === 'admin';
    const rawMembers = group?.members;
    const members = useMemo(
        () => (Array.isArray(rawMembers) ? rawMembers : []),
        [rawMembers],
    );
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

    const openEditor = () =>
        showModalWindow?.({
            title: 'Edit group',
            type: 'window',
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

    const openAddMembers = () =>
        showModalWindow?.({
            title: 'Add members',
            type: 'window',
            subtitle: group.title || 'Group',
            icon: <NewUserIcon />,
            size: 'small',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <AddMembersForm
                    group={group}
                    profileId={profileId}
                    chatPeople={chatPeople}
                    followIds={followIds}
                    showToast={showToast}
                    onClose={requestCloseModal}
                    onUpdated={onUpdated}
                />
            ),
        });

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
        <div className="messages_info_panel">
            <div className="messages_info_panel_tools">
                <Tooltip text="Edit group">
                    <IconButton label="Edit group" onClick={openEditor}>
                        <EditIcon />
                    </IconButton>
                </Tooltip>
                {onClose ? (
                    <IconButton label="Close group info" onClick={onClose}>
                        <CrossIcon />
                    </IconButton>
                ) : null}
            </div>

            <div className="messages_info_panel_hero">
                <ChatPhoto
                    data={{ avatar: group.photo, title: group.title }}
                    label="Open group photo"
                />
                <p className="messages_info_panel_title">
                    {group.title || 'Group'}
                </p>
                {group.description ? (
                    <p className="messages_info_panel_description">
                        {group.description}
                    </p>
                ) : null}
            </div>

            <div className="messages_info_panel_details">
                <ChatStats
                    conversation={group}
                    revision={revision}
                    active={active}
                />
                <CopyButton
                    className="messages_info_panel_button"
                    text={absoluteUrl(`/messages/${group._id}`)}
                    copiedLabel="Link copied"
                    onError={() =>
                        showToast?.({
                            type: 'error',
                            message: 'Could not copy the link',
                        })
                    }
                >
                    Copy invite link
                </CopyButton>
                <ExportChatButton conversation={group} showToast={showToast} />
            </div>

            <div className="messages_info_panel_members">
                <div className="messages_info_panel_members_head">
                    <p>
                        {members.length}{' '}
                        {pluralize(members.length, 'member', 'members')}
                    </p>
                    <Tooltip text="Add members">
                        <IconButton
                            label="Add members"
                            onClick={openAddMembers}
                        >
                            <NewUserIcon />
                        </IconButton>
                    </Tooltip>
                </div>

                <ul className="messages_info_panel_list">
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
                                className={`messages_info_panel_member${
                                    busy
                                        ? ' messages_info_panel_member_busy'
                                        : ''
                                }`}
                            >
                                <UserBadge
                                    data={member}
                                    size={36}
                                    online={online}
                                    meta={
                                        status ||
                                        (online
                                            ? 'Online'
                                            : showPresence && lastSeen
                                              ? lastSeenLabel(lastSeen)
                                              : 'Participant')
                                    }
                                />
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
                                        <IconButton
                                            size="sm"
                                            disabled={busy}
                                            label="Member actions"
                                        >
                                            <ThreeDotsIcon />
                                        </IconButton>
                                    </Popup>
                                ) : null}
                            </li>
                        );
                    })}
                </ul>
            </div>

            <DangerButton className="messages_info_panel_leave" onClick={leave}>
                <LogoutIcon />
                Leave group
            </DangerButton>
        </div>
    );
}
