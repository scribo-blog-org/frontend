'use client';

import { useState, useContext, useEffect } from 'react';
import { AppContext } from '@/providers/AppProviders';
import { useNavigate, Link } from '@/navigation';

import InputField from '../../components/Ui/InputField/index';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import Field from '../../components/Ui/Field/index';

import {
    verificationGoogle,
    loginGoogle,
    loginUsername,
} from '../../api/auth.api';
import { FIELD_LIMITS } from '../../constants/fieldLimits';

import AuthLayout from '../../layouts/AuthLayout';

import '../Auth/Auth.scss';

import GoogleAuthButton from '../../components/GoogleAuthButton/index';

const Login = () => {
    const navigate = useNavigate();
    const [googleToken, setGoogleToken] = useState<any>(null);
    const [pendingAuth, setPendingAuth] = useState<any>(null);
    const [fields, setFields] = useState<any>({
        userName: '',
        userPassword: '',
    });
    const [errors, setErrors] = useState<any>({});
    const [credentialsError, setCredentialsError] = useState(false);
    const { showToast } = useContext(AppContext);

    useEffect(() => {
        const do_login = async () => {
            setPendingAuth('google');
            try {
                const result = await verificationGoogle(googleToken);

                if (
                    result?.status === true &&
                    result.data?.is_registered === false
                ) {
                    navigate('/auth/register', {
                        state: {
                            google_token: googleToken,
                            email: result.data.email,
                        },
                    });
                    return;
                }

                if (
                    result?.status === true &&
                    result.data?.is_registered === true
                ) {
                    await loginGoogle(googleToken);
                    navigate('/');
                    showToast({
                        message: 'You are signed in!',
                        type: 'success',
                    });
                    return;
                }

                showToast({
                    message: 'Could not sign in with Google',
                    type: 'error',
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

    const handleFocus = (fieldName: any) => {
        const other = { ...errors };
        delete other[fieldName];
        if (credentialsError) {
            delete other.userPassword;
            setCredentialsError(false);
        }
        setErrors(other);
    };

    const field_validation = () => {
        let is_error = false;
        if (fields.userName.length < FIELD_LIMITS.login.min) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                userName: `Login must be at least ${FIELD_LIMITS.login.min} characters`,
            }));
            is_error = true;
        }
        if (fields.userName.length > FIELD_LIMITS.login.max) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                userName: `Login must be at most ${FIELD_LIMITS.login.max} characters`,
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
        return !is_error;
    };

    const locked = Boolean(pendingAuth);
    const guardLink = (e: any) => {
        if (locked) {
            e.preventDefault();
        }
    };

    const handleLogin = async () => {
        if (locked || !field_validation()) {
            return;
        }

        setPendingAuth('password');
        let result;
        try {
            result = await loginUsername(fields.userName, fields.userPassword);
        } finally {
            setPendingAuth(null);
        }

        if (result?.status === true) {
            navigate('/');
            showToast({ message: 'You are signed in!', type: 'success' });
            return result;
        }

        if (result?.errors?.body) {
            setErrors(
                Object.fromEntries(
                    Object.entries(result.errors.body).map(
                        ([field, obj]: any) => [field, obj.message],
                    ),
                ),
            );
        } else {
            let message = 'Incorrect login or password';
            if (!result) {
                message =
                    'Could not sign in. Check your connection and try again';
            } else if (result.statusCode === 429) {
                message = 'Too many attempts. Try again in a few minutes';
            }
            setCredentialsError(true);
            setErrors({ userPassword: message });
        }

        return result;
    };

    return (
        <AuthLayout art="write">
            <form
                className="auth_form"
                onSubmit={(e: any) => {
                    e.preventDefault();
                    handleLogin();
                }}
            >
                <div className="auth_form_head">
                    <h1>Log in</h1>
                </div>
                <div className="auth_form_fields">
                    <Field
                        title="Username or email"
                        error={errors?.userName ?? null}
                    >
                        <InputField
                            className={`userName`}
                            type="text"
                            autoComplete="username"
                            onChange={(e: any) =>
                                setFields({
                                    ...fields,
                                    userName: e.target.value,
                                })
                            }
                            onFocus={() => handleFocus('userName')}
                            placeholder="you@example.com"
                            value={fields.userName}
                            error={
                                errors?.userName ?? (credentialsError || null)
                            }
                            length={FIELD_LIMITS.login.max}
                            disabled={locked}
                        />
                    </Field>
                    <Field
                        title="Password"
                        error={errors?.userPassword ?? null}
                        aside={
                            <Link
                                href="/auth/forgot-password"
                                className="link auth_forgot"
                                aria-disabled={locked}
                                onClick={guardLink}
                            >
                                Forgot password?
                            </Link>
                        }
                    >
                        <InputField
                            className={`userPassword`}
                            type="password"
                            autoComplete="current-password"
                            onChange={(e: any) =>
                                setFields({
                                    ...fields,
                                    userPassword: e.target.value,
                                })
                            }
                            onFocus={() => handleFocus('userPassword')}
                            placeholder="Your password"
                            value={fields.userPassword}
                            error={errors?.userPassword ?? null}
                            length={FIELD_LIMITS.password.max}
                            disabled={locked}
                        />
                    </Field>
                </div>
                <PrimaryButton
                    type="submit"
                    size="lg"
                    isLoading={pendingAuth === 'password'}
                    disabled={locked}
                >
                    Log in
                </PrimaryButton>
                <p className="auth_or">or</p>
                <GoogleAuthButton
                    size="lg"
                    setGoogleToken={setGoogleToken}
                    isLoading={pendingAuth === 'google'}
                    disabled={locked}
                    onClickStart={() => setPendingAuth('google')}
                    onAuthEnd={() => setPendingAuth(null)}
                />
                <p className="auth_note">
                    No account?
                    <Link
                        href={'/auth/register'}
                        aria-disabled={locked}
                        onClick={guardLink}
                    >
                        Sign up
                    </Link>
                </p>
            </form>
        </AuthLayout>
    );
};

export default Login;
