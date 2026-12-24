'use client';

import { useState } from 'react';

import { createGroup } from '../../api/chat.api';
import ActionButton from '../../components/Ui/ActionButton';
import { MetaGrid, ModalFooter, Panel, PanelRow } from '../../components/Ui';
import DropFile from '../../components/Ui/DropFile';
import InputField from '../../components/Ui/InputField';
import SharePostModal from '../../components/SharePostModal';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import InfoIcon from '../../assets/svg/info.svg';
import PeoplesIcon from '../../assets/svg/peoples.svg';

import { PeoplePicker, PickedPeople } from './peoplePicker';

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

const imageDropProps = {
    dropFileType: 'image/*',
    fileTypes: 'SVG, PNG, JPEG, JPG, and others',
};

export const ModalAvatar = ({ src, title }: any) => (
    <UserAvatar
        className="messages_modal_avatar"
        data={{ avatar: src, title }}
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

/**
 * New group in two steps inside one window of a fixed size: the people first,
 * then the name, the photo and the description.
 */
export function CreateGroupForm({
    profileId,
    chatPeople,
    followIds,
    showToast,
    onClose,
    onCreated,
}: any) {
    const [step, setStep] = useState<'people' | 'about'>('people');
    const [name, setName] = useState('');
    const [description, setDescription] = useState('');
    const [photo, setPhoto] = useState<any>(null);
    const [members, setMembers] = useState<any[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const canCreate = name.trim().length >= FIELD_LIMITS.groupName.min;

    const handleCreate = async () => {
        if (!canCreate || isSaving) {
            return;
        }

        setIsSaving(true);
        let result;
        try {
            result = await createGroup(
                {
                    name: name.trim(),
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

    if (step === 'people') {
        return (
            <div key="people" className="messages_group_step">
                <PeoplePicker
                    profileId={profileId}
                    picked={members}
                    onChange={setMembers}
                    chatPeople={chatPeople}
                    followIds={followIds}
                />
                <ModalFooter
                    hint={
                        members.length
                            ? `${members.length} selected`
                            : 'You can add people later'
                    }
                >
                    <ActionButton onClick={onClose}>Cancel</ActionButton>
                    <PrimaryButton onClick={() => setStep('about')}>
                        {members.length ? 'Next' : 'Skip'}
                    </PrimaryButton>
                </ModalFooter>
            </div>
        );
    }

    return (
        <div key="about" className="messages_group_step messages_group_form">
            <DropFile
                value={photo}
                setValue={setPhoto}
                disabled={isSaving}
                {...imageDropProps}
            />
            <InputField
                autoFocus
                value={name}
                placeholder="Group name"
                disabled={isSaving}
                length={FIELD_LIMITS.groupName.max}
                onChange={(event: any) => setName(event.target.value)}
                onKeyDown={(event: any) => {
                    if (event.key === 'Enter') {
                        event.preventDefault();
                        void handleCreate();
                    }
                }}
            />
            <InputField
                value={description}
                placeholder="Description (optional)"
                isMultiline
                multilineRows={3}
                disabled={isSaving}
                length={FIELD_LIMITS.groupDescription.max}
                onChange={(event: any) => setDescription(event.target.value)}
            />
            <PickedPeople
                people={members}
                disabled={isSaving}
                onRemove={(id) =>
                    setMembers((current) =>
                        current.filter((member) => String(member._id) !== id),
                    )
                }
            />
            <ModalFooter hint="You will be the administrator">
                <ActionButton
                    onClick={() => setStep('people')}
                    disabled={isSaving}
                >
                    Back
                </ActionButton>
                <PrimaryButton
                    isLoading={isSaving}
                    disabled={!canCreate}
                    onClick={() => void handleCreate()}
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
        type: 'window',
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
