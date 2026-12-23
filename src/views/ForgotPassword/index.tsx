'use client';

import { useContext, useState } from 'react';
import { AppContext } from '@/providers/AppProviders';
import { Link, useNavigate } from '@/navigation';

import InputField from '../../components/Ui/InputField/index';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import Field from '../../components/Ui/Field/index';
import OtpInput from '../../components/Ui/OtpInput/index';

import {
    requestPasswordReset,
    confirmPasswordReset,
    resetPassword,
} from '../../api/auth.api';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import {
    PASSWORD_MISMATCH,
    isEmail,
    isPasswordLength,
    passwordRules,
    repeatPasswordState,
} from '../../utils/credentials';
import {
    THROTTLED_MESSAGE,
    codeExpired,
    cooldownOf,
    fieldMessages,
    formatCountdown,
    sentCooldownOf,
    throttled,
    useCountdown,
} from '../../utils/emailCode';
import { setAccessToken } from '../../api/http';

import AuthLayout, { type AuthDirection } from '../../layouts/AuthLayout';

import '../Auth/Auth.scss';

const CODE_LENGTH = 6;

const ForgotPassword = () => {
    const navigate = useNavigate();
    const { showToast, setProfile } = useContext(AppContext);
    const [step, setStep] = useState<any>('email');
    const [direction, setDirection] = useState<AuthDirection | undefined>();
    // Each step is a page: going on slides it in from the right, going
    // back from the left.
    const turnTo = (next: string, towards: AuthDirection) => {
        setDirection(towards);
        setStep(next);
    };
    const [pendingAction, setPendingAction] = useState<any>(null);
    const [email, setEmail] = useState<any>('');
    const [code, setCode] = useState<any>(Array(CODE_LENGTH).fill(''));
    const [passwords, setPasswords] = useState<any>({
        newPassword: '',
        newPasswordConfirm: '',
    });
    const [errors, setErrors] = useState<any>({});
    const [resendIn, setResendIn] = useCountdown(0);
    // Shown under the code: "new code sent" or why it was not.
    const [note, setNote] = useState<string | null>(null);

    const locked = Boolean(pendingAction);
    const guardLink = (e: any) => {
        if (locked) {
            e.preventDefault();
        }
    };

    const handleFocus = (fieldName: any) => {
        const other = { ...errors };
        delete other[fieldName];
        setErrors(other);
    };

    const sendCode = async (fromResend: any = false) => {
        if (locked) {
            return;
        }
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
            setErrors({ userEmail: 'Invalid email' });
            return;
        }

        if (fromResend && resendIn > 0) {
            return;
        }

        setPendingAction(fromResend ? 'resend' : 'submit');
        setNote(null);
        let result;
        try {
            result = await requestPasswordReset(email.trim());
        } finally {
            setPendingAction(null);
        }

        if (result?.status === true) {
            setCode(Array(CODE_LENGTH).fill(''));
            setErrors({});
            setResendIn(sentCooldownOf(result));
            if (fromResend) {
                setNote('We sent a new code');
            } else {
                turnTo('code', 'forward');
            }
            return;
        }

        // A code went out less than a minute ago and is still valid: show
        // its step with the time left instead of an error.
        const wait = cooldownOf(result);
        if (wait) {
            setResendIn(wait);
            if (!fromResend) {
                turnTo('code', 'forward');
            }
            return;
        }

        const message = throttled(result)
            ? THROTTLED_MESSAGE
            : fieldMessages(result).userEmail || 'Could not send the code';
        if (fromResend) {
            setNote(message);
        } else {
            setErrors({ userEmail: message });
        }
    };

    const confirmCode = async () => {
        if (locked) {
            return;
        }
        const emailCode = code.join('');

        if (emailCode.length !== CODE_LENGTH) {
            setErrors({ emailCode: ' ' });
            return;
        }

        setPendingAction('submit');
        setNote(null);
        let result;
        try {
            result = await confirmPasswordReset(email.trim(), emailCode);
        } finally {
            setPendingAction(null);
        }

        if (result?.status === true) {
            setPasswords({ newPassword: '', newPasswordConfirm: '' });
            setErrors({});
            turnTo('password', 'forward');
            return;
        }

        if (codeExpired(result)) {
            setCode(Array(CODE_LENGTH).fill(''));
            setResendIn(0);
        }
        setErrors({
            emailCode: throttled(result)
                ? THROTTLED_MESSAGE
                : fieldMessages(result).emailCode || ' ',
        });
    };

    const submitPassword = async () => {
        if (locked) {
            return;
        }
        const next: any = {};
        if (
            passwords.newPassword.length < FIELD_LIMITS.password.min ||
            passwords.newPassword.length > FIELD_LIMITS.password.max
        ) {
            next.newPassword = `Password must be from ${FIELD_LIMITS.password.min} to ${FIELD_LIMITS.password.max} characters`;
        }
        if (
            passwords.newPasswordConfirm.length < FIELD_LIMITS.password.min ||
            passwords.newPasswordConfirm.length > FIELD_LIMITS.password.max
        ) {
            next.newPasswordConfirm = `Password must be from ${FIELD_LIMITS.password.min} to ${FIELD_LIMITS.password.max} characters`;
        }
        if (
            !next.newPassword &&
            !next.newPasswordConfirm &&
            passwords.newPassword !== passwords.newPasswordConfirm
        ) {
            next.newPasswordConfirm = PASSWORD_MISMATCH;
        }
        if (Object.keys(next).length) {
            setErrors(next);
            return;
        }

        setPendingAction('submit');
        let result;
        try {
            result = await resetPassword({
                email: email.trim(),
                emailCode: code.join(''),
                newPassword: passwords.newPassword,
                newPasswordConfirm: passwords.newPasswordConfirm,
            });
        } finally {
            setPendingAction(null);
        }

        if (result?.status === true) {
            setAccessToken(null);
            setProfile(null);
            showToast({
                message: 'Password changed. Log in with the new password.',
                type: 'success',
            });
            navigate('/auth/login');
            return;
        }

        if (throttled(result)) {
            setErrors({ newPasswordConfirm: THROTTLED_MESSAGE });
            return;
        }
        const messages = fieldMessages(result);
        // The code died meanwhile (expired): back to its step, with why.
        if (messages.emailCode) {
            if (codeExpired(result)) {
                setCode(Array(CODE_LENGTH).fill(''));
                setResendIn(0);
            }
            setErrors({ emailCode: messages.emailCode });
            turnTo('code', 'back');
            return;
        }
        setErrors(
            Object.keys(messages).length
                ? messages
                : { newPasswordConfirm: 'Could not change the password' },
        );
    };

    const repeat = repeatPasswordState(
        passwords.newPassword,
        passwords.newPasswordConfirm,
        errors?.newPasswordConfirm,
    );

    const codeError =
        typeof errors?.emailCode === 'string' && errors.emailCode.trim()
            ? errors.emailCode
            : null;

    return (
        <AuthLayout art="key" direction={direction}>
            {step === 'email' ? (
                <form
                    className="auth_form"
                    noValidate
                    onSubmit={(event: any) => {
                        event.preventDefault();
                        sendCode();
                    }}
                >
                    <div className="auth_form_head">
                        <h1>Reset password</h1>
                        <p>We will send a code to the email of your account.</p>
                    </div>
                    <Field title="Email" error={errors?.userEmail ?? null}>
                        <InputField
                            type="email"
                            autoComplete="email"
                            onChange={(e: any) => setEmail(e.target.value)}
                            onFocus={() => handleFocus('userEmail')}
                            placeholder="you@example.com"
                            value={email}
                            error={errors?.userEmail ?? null}
                            success={isEmail(email)}
                            length={FIELD_LIMITS.email.max}
                            disabled={locked}
                        />
                    </Field>
                    <PrimaryButton
                        type="submit"
                        isLoading={pendingAction === 'submit'}
                        disabled={locked}
                    >
                        Send the code
                    </PrimaryButton>
                    <p className="auth_note">
                        Remembered it?
                        <Link
                            href="/auth/login"
                            aria-disabled={locked}
                            onClick={guardLink}
                        >
                            Log in
                        </Link>
                    </p>
                </form>
            ) : null}

            {step === 'code' ? (
                <form
                    className="auth_form"
                    onSubmit={(event: any) => {
                        event.preventDefault();
                        confirmCode();
                    }}
                >
                    <div className="auth_form_head">
                        <h1>Check your email</h1>
                        <p>
                            We sent a code to <b>{email.trim()}</b>.{' '}
                            <button
                                type="button"
                                className="link"
                                disabled={locked}
                                onClick={() => {
                                    setNote(null);
                                    turnTo('email', 'back');
                                }}
                            >
                                Change
                            </button>
                        </p>
                    </div>
                    <Field error={codeError}>
                        <OtpInput
                            length={CODE_LENGTH}
                            value={code}
                            onChange={setCode}
                            error={errors?.emailCode}
                            onFocus={() => handleFocus('emailCode')}
                            disabled={locked}
                        />
                    </Field>
                    <PrimaryButton
                        type="submit"
                        isLoading={pendingAction === 'submit'}
                        disabled={locked}
                    >
                        Continue
                    </PrimaryButton>
                    <p className="auth_note" aria-live="polite">
                        {note ? `${note}. ` : null}
                        {resendIn > 0 ? (
                            `Send again in ${formatCountdown(resendIn)}`
                        ) : (
                            <button
                                type="button"
                                className="auth_note_action"
                                disabled={locked}
                                onClick={() => sendCode(true)}
                            >
                                {pendingAction === 'resend'
                                    ? 'Sending…'
                                    : 'Send the code again'}
                            </button>
                        )}
                    </p>
                </form>
            ) : null}

            {step === 'password' ? (
                <form
                    className="auth_form"
                    onSubmit={(event: any) => {
                        event.preventDefault();
                        submitPassword();
                    }}
                >
                    <div className="auth_form_head">
                        <h1>New password</h1>
                        <p>You will log in with it from now on.</p>
                    </div>
                    <div className="auth_form_fields">
                        <Field
                            title="New password"
                            rules={passwordRules(passwords.newPassword)}
                            error={errors?.newPassword ?? null}
                        >
                            <InputField
                                type="password"
                                autoComplete="new-password"
                                length={FIELD_LIMITS.password.max}
                                onChange={(e: any) =>
                                    setPasswords({
                                        ...passwords,
                                        newPassword: e.target.value,
                                    })
                                }
                                onFocus={() => handleFocus('newPassword')}
                                placeholder="New password"
                                value={passwords.newPassword}
                                error={errors?.newPassword ?? null}
                                success={isPasswordLength(
                                    passwords.newPassword,
                                )}
                                disabled={locked}
                            />
                        </Field>
                        <Field
                            title="Repeat the password"
                            error={repeat.error}
                            success={repeat.success}
                        >
                            <InputField
                                type="password"
                                autoComplete="new-password"
                                length={FIELD_LIMITS.password.max}
                                onChange={(e: any) =>
                                    setPasswords({
                                        ...passwords,
                                        newPasswordConfirm: e.target.value,
                                    })
                                }
                                onFocus={() =>
                                    handleFocus('newPasswordConfirm')
                                }
                                placeholder="Repeat the password"
                                value={passwords.newPasswordConfirm}
                                error={repeat.error}
                                success={repeat.success}
                                disabled={locked}
                            />
                        </Field>
                    </div>
                    <PrimaryButton
                        type="submit"
                        isLoading={pendingAction === 'submit'}
                        disabled={locked}
                    >
                        Change password
                    </PrimaryButton>
                    <p className="auth_note">
                        <Link
                            href="/auth/login"
                            aria-disabled={locked}
                            onClick={guardLink}
                        >
                            Back to log in
                        </Link>
                    </p>
                </form>
            ) : null}
        </AuthLayout>
    );
};

export default ForgotPassword;
