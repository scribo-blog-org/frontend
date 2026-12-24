'use client';

import { useContext, useState } from 'react';
import { Link, useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { createSupportRequest } from '../../api/support.api';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import { SUPPORT_KINDS } from './constants';

import PageHeader from '../../components/PageHeader';
import RichInputField from '../../components/RichInputField';
import ActionButton from '../../components/Ui/ActionButton';
import ChoiceCards from '../../components/Ui/ChoiceCards';
import Field from '../../components/Ui/Field/index';
import InputField from '../../components/Ui/InputField';
import PrimaryButton from '../../components/Ui/PrimaryButton';

import './Support.scss';

type Fields = {
    userEmail: string;
    supportKind: string;
    supportMessage: string;
};

type Errors = Partial<Record<keyof Fields, string>>;

const { min: MESSAGE_MIN, max: MESSAGE_MAX } = FIELD_LIMITS.supportMessage;

const validate = (fields: Fields, isGuest: boolean) => {
    const errors: Errors = {};
    const message = fields.supportMessage.trim();

    if (!message) {
        errors.supportMessage = 'Write a message';
    } else if (message.length < MESSAGE_MIN) {
        errors.supportMessage = `Message must be at least ${MESSAGE_MIN} characters`;
    } else if (fields.supportMessage.length > MESSAGE_MAX) {
        errors.supportMessage = `Message must be at most ${MESSAGE_MAX} characters`;
    }

    if (
        isGuest &&
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.userEmail.trim())
    ) {
        errors.userEmail = 'Enter a valid email';
    }

    return errors;
};

/** A new support request, for guests and signed-in people alike. */
const Support = () => {
    const navigate = useNavigate();
    const { showToast, profile, profileLoading } = useContext(AppContext);
    const isGuest = !profile;
    const [isLoading, setIsLoading] = useState(false);
    const [fields, setFields] = useState<Fields>({
        userEmail: '',
        supportKind: 'request',
        supportMessage: '',
    });
    const [errors, setErrors] = useState<Errors>({});

    const setField = (name: keyof Fields, value: string) =>
        setFields((previous) => ({ ...previous, [name]: value }));

    const clearError = (name: keyof Fields) =>
        setErrors((previous) => ({ ...previous, [name]: undefined }));

    const fail = (message?: string) =>
        showToast({
            message: message || 'Could not send the message',
            type: 'error',
        });

    const handleSubmit = async () => {
        if (isLoading || profileLoading) {
            return;
        }

        const found = validate(fields, isGuest);
        setErrors(found);
        if (Object.keys(found).length) {
            return;
        }

        setIsLoading(true);
        try {
            const result = await createSupportRequest({
                supportKind: fields.supportKind,
                supportMessage: fields.supportMessage.trim(),
                ...(isGuest ? { userEmail: fields.userEmail.trim() } : {}),
            });

            if (result.status === true && result.data?.access_key) {
                showToast({
                    message: isGuest
                        ? 'Message sent. We will write to the email you provided.'
                        : 'Message sent',
                    type: 'success',
                });
                navigate(`/support/${result.data.access_key}`);
                return;
            }

            fail(result.message);

            if (result?.errors?.body) {
                setErrors(
                    Object.fromEntries(
                        Object.entries(result.errors.body).map(
                            ([field, error]: any) => [field, error.message],
                        ),
                    ),
                );
            }
        } catch {
            fail();
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="support_page">
            <PageHeader
                title="New request"
                description={
                    isGuest ? (
                        <>
                            <Link className="link" href="/auth/login">
                                Log in
                            </Link>{' '}
                            to get replies on the site and write in the thread
                            yourself.
                        </>
                    ) : (
                        'Replies will arrive on the site, and you can write in the thread.'
                    )
                }
                actions={
                    isGuest ? null : (
                        <ActionButton
                            disabled={isLoading}
                            onClick={() => navigate('/support/mine')}
                        >
                            My requests
                        </ActionButton>
                    )
                }
            />
            <form
                className="support_page_form"
                noValidate
                onSubmit={(event) => {
                    event.preventDefault();
                    handleSubmit();
                }}
            >
                <Field title="Topic" error={errors.supportKind ?? null}>
                    <ChoiceCards
                        label="Topic"
                        options={SUPPORT_KINDS}
                        value={fields.supportKind}
                        disabled={isLoading}
                        onChange={(value) => {
                            clearError('supportKind');
                            setField('supportKind', value);
                        }}
                    />
                </Field>
                <Field title="Message" error={errors.supportMessage ?? null}>
                    <RichInputField
                        preset="social"
                        isMultiline={true}
                        multilineRows={8}
                        length={MESSAGE_MAX}
                        value={fields.supportMessage}
                        placeholder="Describe the situation"
                        onChange={(event: any) =>
                            setField('supportMessage', event.target.value)
                        }
                        onFocus={() => clearError('supportMessage')}
                        error={errors.supportMessage ?? null}
                        disabled={isLoading}
                    />
                </Field>
                {isGuest ? (
                    <Field
                        title="Email"
                        hint="The reply comes to this email"
                        error={errors.userEmail ?? null}
                    >
                        <InputField
                            type="email"
                            autoComplete="email"
                            value={fields.userEmail}
                            placeholder="you@example.com"
                            onChange={(event: any) =>
                                setField('userEmail', event.target.value)
                            }
                            onFocus={() => clearError('userEmail')}
                            error={errors.userEmail ?? null}
                            length={FIELD_LIMITS.email.max}
                            disabled={isLoading}
                        />
                    </Field>
                ) : null}
                <PrimaryButton
                    type="submit"
                    isLoading={isLoading}
                    disabled={profileLoading}
                >
                    Send
                </PrimaryButton>
            </form>
        </div>
    );
};

export default Support;
