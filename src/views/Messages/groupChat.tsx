'use client';

import { useEffect, useMemo, useRef, useState } from 'react';

import { createGroup } from '../../api/chat.api';
import { searchUsers } from '../../api/search.api';
import UserBadge from '../../components/UserBadge';
import UserRow from '../../components/UserRow';
import ActionButton from '../../components/Ui/ActionButton';
import { MetaGrid, ModalFooter, Panel, PanelRow } from '../../components/Ui';
import DropFile from '../../components/Ui/DropFile';
import InputField from '../../components/Ui/InputField';
import SharePostModal from '../../components/SharePostModal';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import SearchSelect from '../../components/Ui/SearchSelect';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import DefaultProfileAvatar from '../../assets/images/default-profile-avatar.png';
import InfoIcon from '../../assets/svg/info.svg';
import PeoplesIcon from '../../assets/svg/peoples.svg';
import { imageSrc } from '../../utils/image';

export const isGroupChat = (item: any) => item?.kind === 'group';

export function groupListPatch(detail: any, previous: any = {}) {
    return {
        ...previous,
        _id: detail._id,
        kind: 'group',
        title: detail.title,
        description: detail.description || '',
        photo: detail.photo || null,
        member_count: Array.isArray(detail.members)
            ? detail.members.length
            : previous.member_count,
        my_role: detail.my_role,
        participant: null,
    };
}

export const TypingDots = () => (
    <span className="user_activity_status_dots" aria-hidden="true">
        <span />
        <span />
        <span />
    </span>
);

export function UserSearchSelect({
    excludeIds = [],
    onPick,
    placeholder = 'Search by nickname',
    className = '',
    disabled = false,
}: any) {
    const [options, setOptions] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const excludeKey = excludeIds.map(String).join(',');
    const timerRef = useRef<number | null>(null);
    const requestRef = useRef(0);
    const lastNeedleRef = useRef('');

    const reset = () => {
        if (timerRef.current) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        }
        requestRef.current += 1;
        lastNeedleRef.current = '';
        setLoading(false);
        setOptions([]);
    };

    const handleInput = (raw: string) => {
        const needle = String(raw || '')
            .trim()
            .replace(/^@/, '');

        if (needle.length < 2) {
            reset();
            return;
        }

        if (needle === lastNeedleRef.current) {
            return;
        }

        if (timerRef.current) {
            window.clearTimeout(timerRef.current);
        }
        setLoading(true);

        timerRef.current = window.setTimeout(async () => {
            timerRef.current = null;
            const requestId = requestRef.current + 1;
            requestRef.current = requestId;
            lastNeedleRef.current = needle;

            const users = await searchUsers(needle);
            if (requestId !== requestRef.current) {
                return;
            }

            const excluded = new Set(excludeKey.split(',').filter(Boolean));
            const next = (Array.isArray(users) ? users : [])
                .filter(
                    (user: any) => user?._id && !excluded.has(String(user._id)),
                )
                .map((user: any) => ({
                    value: String(user._id),
                    name: user.nick_name || 'User',
                    user,
                    render: () => (
                        <UserBadge
                            data={user}
                            asLink={false}
                            hoverCard={false}
                        />
                    ),
                }));

            setOptions(next);
            setLoading(false);
        }, 300);
    };

    useEffect(
        () => () => {
            if (timerRef.current) {
                window.clearTimeout(timerRef.current);
            }
        },
        [],
    );

    return (
        <SearchSelect
            className={className}
            options={options}
            placeholder={placeholder}
            emptyLabel="Nothing found"
            loading={loading}
            disabled={disabled}
            minSearchLength={2}
            clearOnSelect
            onInput={handleInput}
            onSelect={(option: any) => {
                reset();
                if (option?.user) {
                    onPick(option.user);
                }
            }}
        />
    );
}

const imageDropProps = {
    dropFileType: 'image/*',
    fileTypes: 'SVG, PNG, JPEG, JPG, and others',
};

export const ModalAvatar = ({ src }: any) => (
    <img
        className="messages_modal_avatar"
        src={imageSrc(src, DefaultProfileAvatar)}
        alt=""
    />
);

export function JoinGroupPrompt({ invite, onAccept, onDecline }: any) {
    const [isJoining, setIsJoining] = useState(false);
    const count = Number(invite?.member_count) || 0;

    return (
        <div className="messages_modal_body">
            {invite?.description ? (
                <Panel title="About">
                    <PanelRow>
                        <span className="messages_join_description">
                            {invite.description}
                        </span>
                    </PanelRow>
                </Panel>
            ) : null}
            <MetaGrid
                items={[
                    {
                        label: 'Participants',
                        value: count,
                        icon: <PeoplesIcon />,
                    },
                    {
                        label: 'Type',
                        value: 'Group chat',
                        icon: <InfoIcon />,
                    },
                ]}
            />
            <ModalFooter hint="You will join as a participant">
                <ActionButton onClick={onDecline} disabled={isJoining}>
                    Decline
                </ActionButton>
                <PrimaryButton
                    isLoading={isJoining}
                    onClick={async () => {
                        if (isJoining) return;
                        setIsJoining(true);
                        try {
                            await onAccept();
                        } finally {
                            setIsJoining(false);
                        }
                    }}
                >
                    Join chat
                </PrimaryButton>
            </ModalFooter>
        </div>
    );
}

export function CreateGroupForm({
    profileId,
    showToast,
    onClose,
    onCreated,
}: any) {
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [photo, setPhoto] = useState<any>(null);
    const [members, setMembers] = useState<any[]>([]);
    const [isSaving, setIsSaving] = useState(false);

    const excludeIds = useMemo(
        () => [profileId, ...members.map((member) => member._id)],
        [profileId, members],
    );

    const handleCreate = async () => {
        const title = name.trim();
        if (title.length < FIELD_LIMITS.groupName.min || isSaving) {
            return;
        }

        setIsSaving(true);
        let result;
        try {
            result = await createGroup(
                {
                    name: title,
                    description: description.trim(),
                    memberIds: members.map((member) => member._id),
                },
                photo,
            );
        } finally {
            setIsSaving(false);
        }

        if (!result?.status) {
            showToast?.({
                type: 'error',
                message: result?.message || 'Could not create the group',
            });
            return;
        }

        onCreated(result.data);
        onClose();
    };

    return (
        <div className="messages_group_form messages_modal_body">
            <Panel title="About">
                <div className="messages_panel_fields">
                    <DropFile
                        value={photo}
                        setValue={setPhoto}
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
            </Panel>
            <Panel
                title={`Participants${members.length ? ` · ${members.length}` : ''}`}
            >
                <div className="messages_panel_fields">
                    <UserSearchSelect
                        excludeIds={excludeIds}
                        placeholder="Add people"
                        disabled={isSaving}
                        onPick={(user: any) =>
                            setMembers((current) =>
                                current.some(
                                    (member) =>
                                        String(member._id) === String(user._id),
                                )
                                    ? current
                                    : [...current, user],
                            )
                        }
                    />
                </div>
                {members.map((member) => (
                    <UserRow
                        key={member._id}
                        className="messages_group_member"
                        user={member}
                        asLink={false}
                        status={false}
                        trailing={
                            <ActionButton
                                variant="quiet"
                                size="sm"
                                className="messages_panel_text_button"
                                disabled={isSaving}
                                onClick={() =>
                                    setMembers((current) =>
                                        current.filter(
                                            (item) =>
                                                String(item._id) !==
                                                String(member._id),
                                        ),
                                    )
                                }
                            >
                                Remove
                            </ActionButton>
                        }
                    />
                ))}
            </Panel>
            <ModalFooter hint="You will be the administrator">
                <ActionButton onClick={onClose} disabled={isSaving}>
                    Cancel
                </ActionButton>
                <PrimaryButton
                    isLoading={isSaving}
                    disabled={name.trim().length < FIELD_LIMITS.groupName.min}
                    onClick={handleCreate}
                >
                    Create
                </PrimaryButton>
            </ModalFooter>
        </div>
    );
}

export function openGroupShareModal({
    group,
    showModalWindow,
    showToast,
    onClose,
    onBackToInfo,
}: any) {
    showModalWindow?.({
        title: 'Share',
        size: 'small',
        showCloseButton: true,
        closeFunc: () => {},
        content: (
            <SharePostModal
                sharePath={`/messages/${group._id}`}
                postTitle={group.title || 'Group'}
                linkLabel="Link to the chat"
                excludeConversationId={group._id}
                sentLabel="Link sent to the chat"
                failLabel="Could not send the link"
                loginHint="Log in to send this chat as a message."
                showToast={showToast}
                requestCloseModal={onClose}
                onBack={onBackToInfo}
            />
        ),
    });
}
