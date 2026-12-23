'use client';

import { useEffect, useRef, useState, type DragEvent } from 'react';

import { ActionButton, DangerButton } from '../Ui';
import UserAvatar from '../UserBadge/UserAvatar';

import CrossIcon from '../../assets/svg/cross-icon.svg';

import './AvatarField.scss';

const MAX_SIZE_MB = 4;
// What the backend accepts for avatars.
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const TYPES_LABEL = 'JPEG, PNG, WebP or GIF';

type AvatarFieldProps = {
    /** The saved picture, a newly picked file, or nothing. */
    value: File | string | null | undefined;
    /** Its initials stand in while there is no picture. */
    name?: string;
    onChange: (file: File | null) => void;
    onError: (message: string) => void;
    error?: string | null;
    disabled?: boolean;
};

/** Picture of the account: preview, upload (or drop a file) and remove. */
const AvatarField = ({
    value,
    name,
    onChange,
    onError,
    error,
    disabled = false,
}: AvatarFieldProps) => {
    const inputRef = useRef<HTMLInputElement>(null);
    const [picked, setPicked] = useState<string | null>(null);
    const [dragged, setDragged] = useState(false);

    useEffect(() => {
        if (!(value instanceof File)) {
            setPicked(null);
            return;
        }

        const url = URL.createObjectURL(value);
        setPicked(url);

        return () => URL.revokeObjectURL(url);
    }, [value]);

    const picture = value instanceof File ? picked : value;

    const pick = (file?: File) => {
        if (!file || disabled) {
            return;
        }

        if (!TYPES.includes(file.type)) {
            onError(`Choose a ${TYPES_LABEL} file`);
        } else if (file.size > MAX_SIZE_MB * 1024 * 1024) {
            onError(`The photo must be up to ${MAX_SIZE_MB} MB`);
        } else {
            onChange(file);
        }
    };

    const handleDrop = (event: DragEvent) => {
        event.preventDefault();
        setDragged(false);
        pick(event.dataTransfer.files[0]);
    };

    return (
        <div
            className={`avatar_field${dragged ? ' avatar_field_dragged' : ''}`}
            onDragOver={(event) => {
                event.preventDefault();
                setDragged(!disabled);
            }}
            onDragLeave={(event) => {
                if (
                    !event.currentTarget.contains(event.relatedTarget as Node)
                ) {
                    setDragged(false);
                }
            }}
            onDrop={handleDrop}
        >
            <UserAvatar
                data={{ avatar: picture, nick_name: name }}
                size={80}
                className="avatar_field_picture"
            />
            <div className="avatar_field_copy">
                <div className="avatar_field_actions">
                    <ActionButton
                        disabled={disabled}
                        onClick={() => inputRef.current?.click()}
                    >
                        {value ? 'Change photo' : 'Upload photo'}
                    </ActionButton>
                    {value ? (
                        <DangerButton
                            disabled={disabled}
                            onClick={() => onChange(null)}
                        >
                            <CrossIcon />
                            Remove
                        </DangerButton>
                    ) : null}
                </div>
                <p
                    className={`avatar_field_hint${error ? ' avatar_field_hint_error' : ''}`}
                    role={error ? 'alert' : undefined}
                >
                    {error || `${TYPES_LABEL}, up to ${MAX_SIZE_MB} MB`}
                </p>
            </div>
            <input
                ref={inputRef}
                type="file"
                accept={TYPES.join(',')}
                hidden
                disabled={disabled}
                onChange={(event) => {
                    pick(event.target.files?.[0]);
                    // Lets the same file be picked again after Remove.
                    event.target.value = '';
                }}
            />
        </div>
    );
};

export default AvatarField;
