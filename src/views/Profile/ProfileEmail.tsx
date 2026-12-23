'use client';

import { useContext } from 'react';

import { AppContext } from '@/providers/AppProviders';

import CopyValue from '../../components/Ui/CopyValue';

import MailIcon from '../../assets/svg/mail.svg';

/** Email in the profile header: a click copies it. */
const ProfileEmail = ({ email }: { email: string }) => {
    const { showToast } = useContext(AppContext);

    return (
        <CopyValue
            className="profile_info_detail"
            text={email}
            label={`Copy email ${email}`}
            icon={<MailIcon aria-hidden="true" />}
            onCopied={() =>
                showToast({ type: 'success', message: 'Email copied' })
            }
            onError={() =>
                showToast({
                    type: 'error',
                    message: 'Could not copy. Select the email and copy it.',
                })
            }
        />
    );
};

export default ProfileEmail;
