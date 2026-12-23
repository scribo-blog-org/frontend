'use client';

import { useContext, useEffect, useRef, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';

import { copyText } from '../../utils/share';

import CopyIcon from '../../assets/svg/copy.svg';
import MailIcon from '../../assets/svg/mail.svg';

const COPIED_MS = 2000;

/** Email in the profile header: a click copies it, the icon turns to a tick. */
const ProfileEmail = ({ email }: { email: string }) => {
    const { showToast } = useContext(AppContext);
    const [copied, setCopied] = useState(false);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    useEffect(() => () => clearTimeout(timer.current), []);

    const copy = async () => {
        try {
            await copyText(email);
        } catch {
            showToast({
                type: 'error',
                message: 'Could not copy. Select the email and copy it.',
            });
            return;
        }

        showToast({ type: 'success', message: 'Email copied' });
        clearTimeout(timer.current);
        setCopied(true);
        timer.current = setTimeout(() => setCopied(false), COPIED_MS);
    };

    return (
        <button
            type="button"
            className={`profile_info_detail profile_info_email${copied ? ' profile_info_email_copied' : ''}`}
            aria-label={`Copy email ${email}`}
            onClick={copy}
        >
            <MailIcon aria-hidden="true" />
            <span>{email}</span>
            <span className="profile_info_email_copy" aria-hidden="true">
                <CopyIcon className="profile_info_email_copy_icon" />
                <svg
                    className="profile_info_email_copy_done"
                    viewBox="0 0 24 24"
                    fill="none"
                >
                    <path
                        d="M5 14L8.5 17.5L19 6.5"
                        pathLength={1}
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                    />
                </svg>
            </span>
        </button>
    );
};

export default ProfileEmail;
