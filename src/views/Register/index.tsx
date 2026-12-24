'use client';

import { useNavigate, useLocation, Link } from '@/navigation';
import { useContext, useEffect, useState } from 'react';
import { AppContext } from '@/providers/AppProviders';

import {
    emailRegister,
    googleRegister,
    veriticationEmailConfirm,
    verificationGoogle,
    loginGoogle,
    verificationEmail,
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
    RESEND_SECONDS,
    THROTTLED_MESSAGE,
    codeExpired,
    cooldownOf,
    fieldMessages,
    formatCountdown,
    sentCooldownOf,
    throttled,
    useCountdown,
} from '../../utils/emailCode';

import InputField from '../../components/Ui/InputField/index';
import DropFile from '../../components/Ui/DropFile/index';
import GoogleAuthButton from '../../components/GoogleAuthButton/index';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import Field from '../../components/Ui/Field/index';
import OtpInput from '../../components/Ui/OtpInput/index';

import AuthLayout, { type AuthDirection } from '../../layouts/AuthLayout';

import '../Auth/Auth.scss';

import AvatarIcon from '../../assets/svg/avatar-icon.svg';

const RegisterForm = ({
    email = null,
    google_token = null,
    gmail_code = null,
    direction,
}: any) => {
    const navigate = useNavigate();

    const [fields, setFields] = useState<any>({
        userNickName: '',
        userPassword: '',
        userDescription: '',
        userAvatar: null,
    });
    // Checked here only: the server gets one password.
    const [passwordRepeat, setPasswordRepeat] = useState('');
    const [errors, setErrors] = useState<any>({});
    const { showToast } = useContext(AppContext);
    const [isLoading, setIsLoading] = useState<any>(false);

    if (!(google_token || (email && gmail_code))) {
        return <></>;
    }

    const add_errors_to_image = (new_errors: any) => {
        const updated_errors = { ...errors };

        if (!updated_errors.userAvatar) {
            updated_errors.userAvatar = [];
        }

        for (const new_error of new_errors) {
            updated_errors.userAvatar.push(new_error);
        }
        setErrors(updated_errors);
    };

    const clear_errors_from_image = () => {
        const updated_errors = { ...errors };

        if (updated_errors.userAvatar) {
            delete updated_errors.userAvatar;
        }

        setErrors(updated_errors);
    };

    const handleFocus = (fieldName: any) => {
        const other = { ...errors };
        delete other[fieldName];
        setErrors(other);
    };

    const field_validation = () => {
        let is_error = false;
        if (fields.userNickName.length < FIELD_LIMITS.nick.min) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                userNickName: `Name must be at least ${FIELD_LIMITS.nick.min} characters`,
            }));
            is_error = true;
        }
        if (fields.userNickName.length > FIELD_LIMITS.nick.max) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                userNickName: `Name must be at most ${FIELD_LIMITS.nick.max} characters`,
            }));
            is_error = true;
        }
        if (fields.userPassword.length < FIELD_LIMITS.password.min) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                userPassword: `Password must be at least ${FIELD_LIMITS.password.min} characters`,
            }));
            is_error = true;
        }
        if (fields.userPassword.length > FIELD_LIMITS.password.max) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                userPassword: `Password must be at most ${FIELD_LIMITS.password.max} characters`,
            }));
            is_error = true;
        }
        if (fields.userPassword !== passwordRepeat) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                passwordRepeat: PASSWORD_MISMATCH,
            }));
            is_error = true;
        }
        if (fields.userDescription.length > FIELD_LIMITS.description.max) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                userDescription: `Description must be at most ${FIELD_LIMITS.description.max} characters`,
            }));
            is_error = true;
        }
        return !is_error;
    };

    const guardLink = (e: any) => {
        if (isLoading) {
            e.preventDefault();
        }
    };

    const handleRegister = async () => {
        if (isLoading) {
            return;
        }
        setIsLoading(true);
        if (!field_validation()) {
            setIsLoading(false);
            return;
        }

        const formData = new FormData();

        for (let field in fields) {
            formData.append(field, fields[field]);
        }

        formData.append('userEmail', email);
        var result;

        try {
            if (google_token) {
                formData.append('googleToken', google_token);
                result = await googleRegister(formData);
            } else {
                formData.append('emailCode', gmail_code);
                result = await emailRegister(formData);
            }
        } finally {
            setIsLoading(false);
        }

        if (result.status === true) {
            navigate('/');
            showToast({ message: 'Welcome to Scribo!', type: 'success' });
        } else {
            if (result?.errors?.body) {
                setErrors(
                    Object.fromEntries(
                        Object.entries(result.errors.body).map(
                            ([field, obj]: any) => [field, obj.message],
                        ),
                    ),
                );
            }
            showToast({ message: 'Error!', type: 'error' });
            return result;
        }
    };

    const handleClick = () => {
        const other = { ...errors };
        delete other.userAvatar;

        setErrors(other);
    };

    const repeat = repeatPasswordState(
        fields.userPassword,
        passwordRepeat,
        errors?.passwordRepeat,
    );

    return (
        <AuthLayout art="profile" direction={direction}>
            <form
                className="auth_form"
                onSubmit={(e: any) => {
                    e.preventDefault();
                    handleRegister();
                }}
            >
                {google_token ? null : <AuthSteps step={3} from={2} />}
                <div className="auth_form_head">
                    <h1>About you</h1>
                    {email ? (
                        <p>
                            Signing up as <b>{email}</b>
                        </p>
                    ) : null}
                </div>
                <div className="auth_avatar">
                    <DropFile
                        value={fields.userAvatar}
                        setValue={(file: any) =>
                            setFields({ ...fields, userAvatar: file })
                        }
                        background={
                            <AvatarIcon className="drop_file_info_avatar_icon app-transition" />
                        }
                        dropFileType="image/*"
                        fileTypes="SVG, PNG, JPEG, JPG, and others"
                        errors={errors?.userAvatar}
                        addNewErrors={add_errors_to_image}
                        clearErrors={clear_errors_from_image}
                        onRemove={handleClick}
                        disabled={isLoading}
                    />
                    <p>Add a photo. You can do it later.</p>
                </div>
                <div className="auth_form_fields">
                    <Field
                        title="Username"
                        hint={`From ${FIELD_LIMITS.nick.min} to ${FIELD_LIMITS.nick.max} characters`}
                        error={errors?.userNickName ?? null}
                    >
                        <InputField
                            className={`user_name`}
                            type="text"
                            autoComplete="username"
                            onChange={(e: any) =>
                                setFields({
                                    ...fields,
                                    userNickName: e.target.value,
                                })
                            }
                            onFocus={() => handleFocus('userNickName')}
                            placeholder="Your name on Scribo"
                            value={fields.userNickName}
                            error={errors?.userNickName ?? null}
                            length={FIELD_LIMITS.nick.max}
                            disabled={isLoading}
                        />
                    </Field>
                    <Field
                        title="Description"
                        hint={`Optional, up to ${FIELD_LIMITS.description.max} characters`}
                        error={errors?.userDescription ?? null}
                    >
                        <InputField
                            className={`description`}
                            type="text"
                            isMultiline={true}
                            length={FIELD_LIMITS.description.max}
                            onChange={(e: any) =>
                                setFields({
                                    ...fields,
                                    userDescription: e.target.value,
                                })
                            }
                            onFocus={() => handleFocus('userDescription')}
                            placeholder="What do you write about?"
                            value={fields.userDescription}
                            error={errors?.userDescription ?? null}
                            disabled={isLoading}
                        />
                    </Field>
                    <Field
                        title="Password"
                        rules={passwordRules(fields.userPassword)}
                        error={errors?.userPassword ?? null}
                    >
                        <InputField
                            className={`password`}
                            type="password"
                            autoComplete="new-password"
                            onChange={(e: any) =>
                                setFields({
                                    ...fields,
                                    userPassword: e.target.value,
                                })
                            }
                            onFocus={() => handleFocus('userPassword')}
                            placeholder="Choose a password"
                            value={fields.userPassword}
                            error={errors?.userPassword ?? null}
                            success={isPasswordLength(fields.userPassword)}
                            length={FIELD_LIMITS.password.max}
                            disabled={isLoading}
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
                            onChange={(e: any) =>
                                setPasswordRepeat(e.target.value)
                            }
                            onFocus={() => handleFocus('passwordRepeat')}
                            placeholder="Repeat the password"
                            value={passwordRepeat}
                            error={repeat.error}
                            success={repeat.success}
                            length={FIELD_LIMITS.password.max}
                            disabled={isLoading}
                        />
                    </Field>
                </div>
                <PrimaryButton type="submit" isLoading={isLoading}>
                    Create account
                </PrimaryButton>
                <p className="auth_note">
                    Already have an account?
                    <Link
                        href={'/auth/login'}
                        aria-disabled={isLoading}
                        onClick={guardLink}
                    >
                        Log in
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
};

const VerifyGmailCode = ({ email, resendAfter, onChangeEmail }: any) => {
    const CODE_LENGTH = 6;

    const [code, setCode] = useState<any>(Array(CODE_LENGTH).fill(''));
    const [errors, setErrors] = useState<any>({});
    const [redigrectToForm, setRedigrectToForm] = useState<any>(false);
    const [isLoading, setIsLoading] = useState<any>(false);
    const [resendIn, setResendIn] = useCountdown(resendAfter ?? RESEND_SECONDS);
    const [isResending, setIsResending] = useState(false);
    // Shown under the button: "new code sent" or why it was not.
    const [note, setNote] = useState<string | null>(null);

    if (!email) return null;

    const resend = async () => {
        if (isResending || resendIn > 0) {
            return;
        }
        setIsResending(true);
        setNote(null);
        try {
            const result = await verificationEmail(email);
            if (result?.status === true) {
                setCode(Array(CODE_LENGTH).fill(''));
                setErrors({});
                setResendIn(sentCooldownOf(result));
                setNote('We sent a new code');
                return;
            }
            const wait = cooldownOf(result);
            if (wait) {
                setResendIn(wait);
                return;
            }
            setNote(
                throttled(result)
                    ? THROTTLED_MESSAGE
                    : fieldMessages(result).userEmail ||
                          'Could not send the code',
            );
        } finally {
            setIsResending(false);
        }
    };

    const handleSubmit = async () => {
        if (isLoading) {
            return;
        }
        setIsLoading(true);
        const fullCode = code.join('');

        if (fullCode.length !== CODE_LENGTH) {
            setErrors({ emailCode: ' ' });
            setIsLoading(false);
            return;
        }

        setNote(null);
        try {
            const result = await veriticationEmailConfirm(email, fullCode);

            if (result?.status === true) {
                setRedigrectToForm(true);
                return;
            }
            if (codeExpired(result)) {
                setCode(Array(CODE_LENGTH).fill(''));
                setResendIn(0);
            }
            if (throttled(result)) {
                setErrors({ emailCode: THROTTLED_MESSAGE });
                return;
            }
            const messages = fieldMessages(result);
            setErrors(
                Object.keys(messages).length ? messages : { emailCode: ' ' },
            );
        } finally {
            setIsLoading(false);
        }
    };

    const busy = isLoading || isResending;
    const codeError =
        typeof errors?.emailCode === 'string' && errors.emailCode.trim()
            ? errors.emailCode
            : null;

    return redigrectToForm ? (
        <RegisterForm
            email={email}
            gmail_code={code.join('')}
            direction="forward"
        />
    ) : (
        <AuthLayout art="letter" direction="forward">
            <form
                className="auth_form"
                onSubmit={(e: any) => {
                    e.preventDefault();
                    handleSubmit();
                }}
            >
                <AuthSteps step={2} from={1} />
                <div className="auth_form_head">
                    <h1>Check your email</h1>
                    <p>
                        We sent a code to <b>{email}</b>.{' '}
                        <button
                            type="button"
                            className="link"
                            disabled={busy}
                            onClick={onChangeEmail}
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
                        onFocus={() => setErrors({})}
                        disabled={busy}
                    />
                </Field>
                <PrimaryButton type="submit" isLoading={isLoading}>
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
                            disabled={busy}
                            onClick={resend}
                        >
                            Send the code again
                        </button>
                    )}
                </p>
            </form>
        </AuthLayout>
    );
};

// `from`: the step the user came from; the bar grows or shrinks from there.
const AuthSteps = ({
    step,
    from,
    total = 3,
}: {
    step: number;
    from?: number;
    total?: number;
}) => (
    <div
        className="auth_steps"
        style={
            from
                ? ({
                      '--auth-steps-from': `${(from / total) * 100}%`,
                  } as React.CSSProperties)
                : undefined
        }
    >
        <p>
            Step {step} of {total}
        </p>
        <span
            className="auth_steps_bar"
            role="progressbar"
            aria-valuemin={1}
            aria-valuemax={total}
            aria-valuenow={step}
            aria-label="Sign-up progress"
        >
            <span style={{ width: `${(step / total) * 100}%` }} />
        </span>
    </div>
);

const Register = () => {
    const locationState = useLocation().state || {};
    const [oauthDraft, setOauthDraft] = useState<any>(null);
    const email = oauthDraft?.email ?? locationState.email;
    const google_token = oauthDraft?.google_token ?? locationState.google_token;
    const gmail_code = locationState.gmail_code;
    const navigate = useNavigate();

    const [fields, setFields] = useState<any>({ email: '' });
    const [errors, setErrors] = useState<any>({});
    const { showToast } = useContext(AppContext);
    const [googleToken, setGoogleToken] = useState<any>();
    const [gmailCodeSedned, setGmailCodeSedned] = useState<any>(false);
    const [resendAfter, setResendAfter] = useState(RESEND_SECONDS);
    // Set once the user steps back from the code to the email.
    const [direction, setDirection] = useState<AuthDirection | undefined>();
    const [pendingAuth, setPendingAuth] = useState<any>(null);

    useEffect(() => {
        const do_login = async () => {
            setPendingAuth('google');
            try {
                const result = await verificationGoogle(googleToken);

                if (result?.status !== true) {
                    showToast({
                        message: 'Could not sign in with Google',
                        type: 'error',
                    });
                    setPendingAuth(null);
                    return;
                }

                if (result.data?.is_registered) {
                    const loginResult = await loginGoogle(googleToken);

                    if (loginResult?.status === true) {
                        navigate('/');
                        showToast({
                            message: 'Signed in!',
                            type: 'success',
                        });
                    } else {
                        setPendingAuth(null);
                    }
                    return;
                }

                setOauthDraft({
                    google_token: googleToken,
                    email: result.data?.email,
                });
                setPendingAuth(null);
            } catch {
                showToast({
                    message: 'Could not sign in with Google',
                    type: 'error',
                });
                setPendingAuth(null);
            }
        };

        if (googleToken) {
            do_login();
        }
    }, [googleToken, navigate, showToast]);

    if (google_token) {
        return <RegisterForm google_token={google_token} email={email} />;
    }

    if (email && gmail_code) {
        return <RegisterForm email={email} gmail_code={gmail_code} />;
    }

    const handleFocus = (fieldName: any) => {
        const other = { ...errors };
        delete other[fieldName];
        setErrors(other);
    };

    const field_validation = () => {
        if (!isEmail(fields.email)) {
            setErrors({
                userEmail: 'Incorrect email!',
            });
            return false;
        }
        return true;
    };

    const locked = Boolean(pendingAuth);
    const guardLink = (e: any) => {
        if (locked) {
            e.preventDefault();
        }
    };

    const handleRegister = async () => {
        if (locked || !field_validation()) {
            return;
        }

        setPendingAuth('email');
        let result;
        try {
            result = await verificationEmail(fields.email);
        } finally {
            setPendingAuth(null);
        }

        if (result?.status === true) {
            setResendAfter(sentCooldownOf(result));
            setGmailCodeSedned(true);
            return;
        }
        // A code went to this email less than a minute ago: it is still
        // valid, so go on to it instead of failing.
        const wait = cooldownOf(result);
        if (wait) {
            setResendAfter(wait);
            setGmailCodeSedned(true);
            return;
        }
        if (throttled(result)) {
            setErrors({ userEmail: THROTTLED_MESSAGE });
            return;
        }
        const messages = fieldMessages(result);
        setErrors(
            Object.keys(messages).length
                ? messages
                : { userEmail: result?.message || 'Could not send the code' },
        );
    };

    return gmailCodeSedned ? (
        <VerifyGmailCode
            email={fields.email}
            resendAfter={resendAfter}
            onChangeEmail={() => {
                setDirection('back');
                setGmailCodeSedned(false);
            }}
        />
    ) : (
        <AuthLayout art="plane" direction={direction}>
            <form
                className="auth_form"
                noValidate
                onSubmit={(e: any) => {
                    e.preventDefault();
                    handleRegister();
                }}
            >
                <AuthSteps
                    step={1}
                    from={direction === 'back' ? 2 : undefined}
                />
                <div className="auth_form_head">
                    <h1>Create an account</h1>
                </div>
                <Field
                    title="Email"
                    hint="We will send a code to confirm it"
                    error={errors?.userEmail ?? null}
                >
                    <InputField
                        className={`email`}
                        type="email"
                        autoComplete="email"
                        onChange={(e: any) =>
                            setFields({
                                ...fields,
                                email: e.target.value,
                            })
                        }
                        onFocus={() => handleFocus('userEmail')}
                        placeholder="you@example.com"
                        value={email ?? fields.email}
                        error={errors?.userEmail ?? null}
                        success={isEmail(fields.email)}
                        confirmed={Boolean(email)}
                        length={FIELD_LIMITS.email.max}
                        disabled={locked}
                    />
                </Field>
                <PrimaryButton
                    isLoading={pendingAuth === 'email'}
                    disabled={locked}
                    type="submit"
                >
                    Continue
                </PrimaryButton>
                <p className="auth_or">or</p>
                <GoogleAuthButton
                    setGoogleToken={setGoogleToken}
                    isLoading={pendingAuth === 'google'}
                    disabled={locked}
                    onClickStart={() => setPendingAuth('google')}
                    onAuthEnd={() => setPendingAuth(null)}
                />
                <p className="auth_note">
                    Already have an account?
                    <Link
                        href={'/auth/login'}
                        aria-disabled={locked}
                        onClick={guardLink}
                    >
                        Log in
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
};

export default Register;
