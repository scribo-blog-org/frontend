'use client';

import { useNavigate } from '@/navigation';
import { useContext, useEffect, useRef, useState } from 'react';
import { AppContext } from '@/providers/AppProviders';

import { editProfile, changePassword } from '../../api/profile.api';
import {
    logout as logoutRequest,
    getSessions,
    deleteSession,
} from '../../api/auth.api';
import {
    disablePush,
    enablePush,
    isDeviceSubscribed,
    pushSupport,
} from '../../utils/push';
import { useInstallPrompt } from '../../hooks/useInstallPrompt';
import { FIELD_LIMITS } from '../../constants/fieldLimits';
import { format_back, format_date_time } from '../../utils/format';

import SideNav, { SideNavList } from '../../components/SideNav';
import SplitLayout from '../../layouts/SplitLayout';
import InputField from '../../components/Ui/InputField/index';
import DropFile from '../../components/Ui/DropFile/index';
import Toggle from '../../components/Ui/Toggle/index';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import ActionButton from '../../components/Ui/ActionButton';
import DangerButton from '../../components/Ui/DangerButton';
import Field from '../../components/Ui/Field';
import Tooltip from '../../components/Ui/Tooltip';
import { Pill } from '../../components/Ui/Panel';
import ThemePicker from '../../components/ThemePicker';
import SiteLinks from '../../components/SiteLinks';

import './Settings.scss';

import AvatarIcon from '../../assets/svg/avatar-icon.svg';
import LogoutIcon from '../../assets/svg/logout.svg';
import TickIcon from '../../assets/svg/tick.svg';

const PRIVACY_KEYS = [
    'isEmailPublic',
    'isSavedPostsPublic',
    'isLastActivityPublic',
] as const;

type PrivacyKey = (typeof PRIVACY_KEYS)[number];
type PrivacyState = Record<PrivacyKey, boolean>;

const Settings = () => {
    const {
        profile,
        setProfile,
        profileLoading,
        showToast,
        themeMode,
        setThemeMode,
    } = useContext(AppContext);
    const [initialized, setInitialized] = useState<any>(false);
    const [activeKey, setActiveKey] = useState<string>('profile');

    useEffect(() => {
        const fromHash = window.location.hash.replace('#', '');
        if (['profile', 'preferences', 'security'].includes(fromHash)) {
            setActiveKey(fromHash);
        }
    }, []);

    const selectSection = (key: string) => {
        setActiveKey(key);
        window.history.replaceState(null, '', '#' + key);
    };
    const [pushOn, setPushOn] = useState<boolean>(false);
    const [pushBusy, setPushBusy] = useState<boolean>(false);
    const [pushSupportState, setPushSupportState] =
        useState<string>('supported');
    const [pushDenied, setPushDenied] = useState<boolean>(false);
    const { mode: installMode, install } = useInstallPrompt();
    const navigate = useNavigate();

    const refreshPush = async () => {
        setPushDenied(Notification.permission === 'denied');
        setPushOn(await isDeviceSubscribed());
    };

    useEffect(() => {
        const support = pushSupport();
        setPushSupportState(support);
        if (support !== 'supported') {
            return;
        }
        void refreshPush();

        let status: PermissionStatus | null = null;
        const onChange = () => void refreshPush();
        navigator.permissions
            ?.query({ name: 'notifications' })
            .then((result) => {
                status = result;
                result.addEventListener('change', onChange);
            })
            .catch(() => undefined);
        window.addEventListener('focus', onChange);

        return () => {
            status?.removeEventListener('change', onChange);
            window.removeEventListener('focus', onChange);
        };
    }, []);

    const togglePush = async (next: boolean) => {
        setPushBusy(true);
        setPushOn(next);
        try {
            if (next) {
                const result = await enablePush(String(profile?._id));
                setPushOn(result === 'enabled');
                setPushDenied(Notification.permission === 'denied');
                if (result === 'unavailable') {
                    showToast({
                        type: 'error',
                        message: 'Could not turn on notifications',
                    });
                }
            } else {
                await disablePush(String(profile?._id));
                setPushOn(false);
            }
        } catch {
            setPushOn(!next);
            showToast({
                type: 'error',
                message: next
                    ? 'Could not turn on notifications'
                    : 'Could not turn off notifications',
            });
        } finally {
            setPushBusy(false);
        }
    };

    const retryPush = async () => {
        if (Notification.permission === 'denied') {
            setPushDenied(true);
            showToast({
                type: 'error',
                message:
                    'Still blocked, allow notifications in the site settings first',
            });
            return;
        }
        await togglePush(true);
    };
    const [errors, setErrors] = useState<any>({});
    const [isLoading, setIsLoading] = useState<any>(false);
    const [passwordLoading, setPasswordLoading] = useState<any>(false);
    const [changingPassword, setChangingPassword] = useState<any>(false);
    const [sessions, setSessions] = useState<any[]>([]);
    const [sessionsLoading, setSessionsLoading] = useState<any>(false);
    const [logoutLoading, setLogoutLoading] = useState<any>(false);
    const [endingSessionId, setEndingSessionId] = useState<any>(null);
    const [passwordFields, setPasswordFields] = useState<any>({
        currentPassword: '',
        newPassword: '',
        newPasswordConfirm: '',
    });

    // Account fields, saved together with the Save button of the Account card.
    const [fields, setFields] = useState<any>({
        userNickName: '',
        userDescription: '',
        userAvatar: null,
    });

    // Privacy toggles, each one saved on its own as soon as it changes.
    const [privacy, setPrivacy] = useState<PrivacyState>({
        isEmailPublic: false,
        isSavedPostsPublic: false,
        isLastActivityPublic: true,
    });
    const [privacyBusy, setPrivacyBusy] = useState<
        Partial<Record<PrivacyKey, boolean>>
    >({});
    const privacyBusyRef = useRef<Partial<Record<PrivacyKey, boolean>>>({});

    const [savedVisible, setSavedVisible] = useState<boolean>(false);
    const savedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(() => {
        return () => {
            if (savedTimerRef.current) {
                clearTimeout(savedTimerRef.current);
            }
        };
    }, []);

    useEffect(() => {
        if (!initialized) {
            setInitialized(true);
            return;
        }

        if (!profileLoading && !profile) {
            navigate('/');
        }
    }, [profileLoading, profile, initialized, navigate]);

    const profileId = profile?._id;
    const profileNickName = profile?.nick_name;
    const profileDescription = profile?.description;
    const profileAvatar = profile?.avatar;
    const profileEmailPublic = profile?.is_email_public;
    const profileSavedPostsPublic = profile?.is_saved_posts_public;
    const profileLastActivityPublic = profile?.is_last_activity_public;
    const hasProfile = Boolean(profile);

    // Sync the account fields only when the account values themselves change,
    // so a privacy toggle saving in the background never wipes unsaved edits.
    useEffect(() => {
        if (!hasProfile) return;

        setFields((prev: any) => ({
            ...prev,
            userNickName: profileNickName ?? '',
            userDescription: profileDescription ?? '',
            userAvatar: profileAvatar,
        }));
    }, [
        hasProfile,
        profileId,
        profileNickName,
        profileDescription,
        profileAvatar,
    ]);

    // Sync the toggles from the profile, but leave any toggle whose request
    // is still in flight on its optimistic value.
    useEffect(() => {
        if (!hasProfile) return;

        const fromProfile: PrivacyState = {
            isEmailPublic: Boolean(profileEmailPublic),
            isSavedPostsPublic: Boolean(profileSavedPostsPublic),
            isLastActivityPublic: profileLastActivityPublic !== false,
        };

        setPrivacy((prev) => {
            const next = { ...prev };
            for (const key of PRIVACY_KEYS) {
                if (!privacyBusyRef.current[key]) {
                    next[key] = fromProfile[key];
                }
            }
            return next;
        });
    }, [
        hasProfile,
        profileId,
        profileEmailPublic,
        profileSavedPostsPublic,
        profileLastActivityPublic,
    ]);

    const save_privacy = async (key: PrivacyKey, value: boolean) => {
        if (privacyBusyRef.current[key]) {
            return;
        }

        privacyBusyRef.current = { ...privacyBusyRef.current, [key]: true };
        setPrivacyBusy((prev) => ({ ...prev, [key]: true }));
        setPrivacy((prev) => ({ ...prev, [key]: value }));

        const formData = new FormData();
        formData.append(key, String(value));

        let saved = false;
        try {
            const result = await editProfile(formData);

            if (result?.status === true) {
                saved = true;
                setProfile((prev: any) => ({
                    ...prev,
                    ...result.data,
                }));
            }
        } catch (error: any) {
            console.log(error);
        } finally {
            privacyBusyRef.current = {
                ...privacyBusyRef.current,
                [key]: false,
            };
            setPrivacyBusy((prev) => ({ ...prev, [key]: false }));
        }

        if (!saved) {
            setPrivacy((prev) => ({ ...prev, [key]: !value }));
            showToast({
                message: 'Could not save the privacy setting',
                type: 'error',
            });
        }
    };

    const showSaved = () => {
        if (savedTimerRef.current) {
            clearTimeout(savedTimerRef.current);
        }
        setSavedVisible(true);
        savedTimerRef.current = setTimeout(() => {
            setSavedVisible(false);
            savedTimerRef.current = null;
        }, 2000);
    };

    useEffect(() => {
        let cancelled = false;

        const loadSessions = async () => {
            setSessionsLoading(true);
            const result = await getSessions();
            if (!cancelled && result?.status) {
                const list = Array.isArray(result.data)
                    ? result.data
                    : Array.isArray(result.data?.sessions)
                      ? result.data.sessions
                      : [];
                setSessions(list);
            }
            if (!cancelled) {
                setSessionsLoading(false);
            }
        };

        loadSessions();

        return () => {
            cancelled = true;
        };
    }, []);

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
        if (fields.userDescription.length > FIELD_LIMITS.description.max) {
            setErrors((prevErrors: any) => ({
                ...prevErrors,
                userDescription: `Description must be at most ${FIELD_LIMITS.description.max} characters`,
            }));
            is_error = true;
        }
        return !is_error;
    };

    const password_field_validation = () => {
        let is_error = false;
        const next: any = {};

        if (
            passwordFields.currentPassword.length < FIELD_LIMITS.password.min ||
            passwordFields.currentPassword.length > FIELD_LIMITS.password.max
        ) {
            next.currentPassword = `Password must be from ${FIELD_LIMITS.password.min} to ${FIELD_LIMITS.password.max} characters`;
            is_error = true;
        }
        if (
            passwordFields.newPassword.length < FIELD_LIMITS.password.min ||
            passwordFields.newPassword.length > FIELD_LIMITS.password.max
        ) {
            next.newPassword = `Password must be from ${FIELD_LIMITS.password.min} to ${FIELD_LIMITS.password.max} characters`;
            is_error = true;
        }
        if (
            passwordFields.newPasswordConfirm.length <
                FIELD_LIMITS.password.min ||
            passwordFields.newPasswordConfirm.length > FIELD_LIMITS.password.max
        ) {
            next.newPasswordConfirm = `Password must be from ${FIELD_LIMITS.password.min} to ${FIELD_LIMITS.password.max} characters`;
            is_error = true;
        }
        if (
            !is_error &&
            passwordFields.newPassword !== passwordFields.newPasswordConfirm
        ) {
            next.newPasswordConfirm = 'Passwords do not match';
            is_error = true;
        }
        if (
            !is_error &&
            passwordFields.currentPassword === passwordFields.newPassword
        ) {
            next.newPassword =
                'The new password must be different from the current one';
            is_error = true;
        }

        if (is_error) {
            setErrors((prev: any) => {
                const other = { ...prev };
                delete other.currentPassword;
                delete other.newPassword;
                delete other.newPasswordConfirm;
                return { ...other, ...next };
            });
        }

        return !is_error;
    };

    const save_password = async () => {
        if (passwordLoading) {
            return;
        }
        setPasswordLoading(true);
        if (!password_field_validation()) {
            setPasswordLoading(false);
            return;
        }

        try {
            const result = await changePassword(passwordFields);

            if (result.status === true) {
                setPasswordFields({
                    currentPassword: '',
                    newPassword: '',
                    newPasswordConfirm: '',
                });
                setErrors((prev: any) => {
                    const next = { ...prev };
                    delete next.currentPassword;
                    delete next.newPassword;
                    delete next.newPasswordConfirm;
                    return next;
                });
                setChangingPassword(false);
                showToast({ message: 'Password changed', type: 'success' });
            } else {
                if (result?.errors?.body) {
                    const formattedErrors = Object.fromEntries(
                        Object.entries(result.errors.body).map(
                            ([field, obj]: any) => [field, obj.message],
                        ),
                    );

                    setErrors((prev: any) => ({ ...prev, ...formattedErrors }));
                }
                showToast({ message: 'Error!', type: 'error' });
            }
        } catch (error: any) {
            console.log(error);
            showToast({ message: 'Error!', type: 'error' });
        } finally {
            setPasswordLoading(false);
        }
    };

    const isProfileDirty = Boolean(
        profile &&
        (fields.userAvatar instanceof File ||
            (fields.userAvatar ?? null) !== (profile.avatar ?? null) ||
            fields.userNickName !== (profile.nick_name ?? '') ||
            fields.userDescription !== (profile.description ?? '')),
    );

    const save_settings = async () => {
        if (isLoading || !isProfileDirty) {
            return;
        }
        setIsLoading(true);
        if (!field_validation()) {
            setIsLoading(false);
            return;
        }

        const formData = new FormData();

        const avatarChanged =
            fields.userAvatar instanceof File ||
            fields.userAvatar !== (profile?.avatar ?? null);

        if (fields.userNickName !== (profile.nick_name ?? '')) {
            formData.append('userNickName', fields.userNickName);
        }
        if (fields.userDescription !== (profile.description ?? '')) {
            formData.append('userDescription', fields.userDescription);
        }

        if (avatarChanged) {
            formData.append('userAvatar', fields.userAvatar ?? '');
        }

        try {
            const result = await editProfile(formData);

            if (result.status === true) {
                const saved = { ...profile, ...result.data };
                setProfile((prev: any) => ({
                    ...prev,
                    ...result.data,
                }));
                setFields((prev: any) => ({
                    ...prev,
                    userNickName: saved.nick_name ?? '',
                    userDescription: saved.description ?? '',
                    userAvatar: saved.avatar,
                }));
                showSaved();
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
        } catch (error: any) {
            console.log(error);
            if (
                error instanceof TypeError &&
                error.message === 'Failed to fetch'
            ) {
                setErrors({
                    userAvatar: ['Max size of image is 5 mb'],
                });
            }
            return { status: 'error', message: 'server not found' };
        } finally {
            setIsLoading(false);
        }
    };

    const handleLogout = async () => {
        setLogoutLoading(true);
        try {
            await logoutRequest();
            setProfile(null);
            showToast({ message: 'You have logged out!', type: 'success' });
            navigate('/');
        } finally {
            setLogoutLoading(false);
        }
    };

    const handleDeleteSession = async (session: any) => {
        setEndingSessionId(session._id);

        const index = sessions.findIndex(
            (item: any) => item._id === session._id,
        );
        const optimistic = !session.isCurrent && index !== -1;

        if (optimistic) {
            setSessions((prev: any) =>
                prev.filter((item: any) => item._id !== session._id),
            );
        }

        const restore = () => {
            if (!optimistic) {
                return;
            }
            setSessions((prev: any) => {
                if (prev.some((item: any) => item._id === session._id)) {
                    return prev;
                }
                const next = [...prev];
                next.splice(Math.min(index, next.length), 0, session);
                return next;
            });
        };

        try {
            const result = await deleteSession(session._id);

            if (!result?.status) {
                restore();
                showToast({
                    message: 'Could not end the session',
                    type: 'error',
                });
                return;
            }

            if (result.data?.wasCurrent) {
                setProfile(null);
                showToast({
                    message: 'Current session ended',
                    type: 'success',
                });
                navigate('/');
                return;
            }

            setSessions((prev: any) =>
                prev.filter((item: any) => item._id !== session._id),
            );
            showToast({ message: 'Session ended', type: 'success' });
        } catch {
            restore();
            showToast({
                message: 'Could not end the session',
                type: 'error',
            });
        } finally {
            setEndingSessionId(null);
        }
    };

    const handleAvatarRemove = () => {
        setFields((prev: any) => ({
            ...prev,
            userAvatar: null,
        }));
    };

    const openPasswordForm = () => {
        setPasswordFields({
            currentPassword: '',
            newPassword: '',
            newPasswordConfirm: '',
        });
        setErrors((prev: any) => {
            const next = { ...prev };
            delete next.currentPassword;
            delete next.newPassword;
            delete next.newPasswordConfirm;
            return next;
        });
        setChangingPassword(true);
    };

    const closePasswordForm = () => {
        setPasswordFields({
            currentPassword: '',
            newPassword: '',
            newPasswordConfirm: '',
        });
        setErrors((prev: any) => {
            const next = { ...prev };
            delete next.currentPassword;
            delete next.newPassword;
            delete next.newPasswordConfirm;
            return next;
        });
        setChangingPassword(false);
    };

    const sectionItems: any[] = [
        {
            title: 'Profile',
            hint: 'Avatar, name, privacy',
            key: 'profile',
            content: (
                <div className="settings_panel settings_panel_profile">
                    <div className="settings_stack">
                        <form
                            className="settings_group settings_group_account"
                            onSubmit={(event: any) => {
                                event.preventDefault();
                                save_settings();
                            }}
                        >
                            <p className="kicker">Account</p>
                            <div className="settings_avatar">
                                <DropFile
                                    value={fields.userAvatar}
                                    setValue={(file: any) =>
                                        setFields((prev: any) => ({
                                            ...prev,
                                            userAvatar: file,
                                        }))
                                    }
                                    background={
                                        <AvatarIcon className="drop_file_info_avatar_icon app-transition" />
                                    }
                                    dropFileType={'image/*'}
                                    fileTypes={
                                        'SVG, PNG, JPEG, JPG, and others'
                                    }
                                    errors={errors?.userAvatar}
                                    addNewErrors={add_errors_to_image}
                                    clearErrors={clear_errors_from_image}
                                    onRemove={handleAvatarRemove}
                                    previewUrl={profile?.avatar}
                                    disabled={isLoading}
                                />
                            </div>
                            {profile?.email ? (
                                <Field title="Email">
                                    <InputField
                                        type="email"
                                        value={profile.email}
                                        confirmed={Boolean(profile.is_verified)}
                                        onChange={() => {}}
                                        disabled={isLoading}
                                    />
                                </Field>
                            ) : null}
                            <Field
                                error={errors?.userNickName ?? null}
                                title={'Username'}
                            >
                                <InputField
                                    className={`user_name`}
                                    type="text"
                                    onChange={(e: any) =>
                                        setFields({
                                            ...fields,
                                            userNickName: e.target.value,
                                        })
                                    }
                                    onFocus={() => handleFocus('userNickName')}
                                    placeholder="User Name"
                                    value={fields?.userNickName}
                                    error={errors?.userNickName ?? null}
                                    length={FIELD_LIMITS.nick.max}
                                    disabled={isLoading}
                                />
                            </Field>
                            <Field
                                error={errors?.userDescription ?? null}
                                title={'Description'}
                            >
                                <InputField
                                    className={`description`}
                                    type="text"
                                    isMultiline={true}
                                    length={FIELD_LIMITS.description.max}
                                    rows={3}
                                    onChange={(e: any) =>
                                        setFields({
                                            ...fields,
                                            userDescription: e.target.value,
                                        })
                                    }
                                    onFocus={() =>
                                        handleFocus('userDescription')
                                    }
                                    placeholder="Description of profile"
                                    value={fields?.userDescription}
                                    error={errors?.userDescription ?? null}
                                    disabled={isLoading}
                                />
                            </Field>
                            <div className="settings_panel_actions settings_account_actions">
                                <span
                                    className={`settings_saved${savedVisible ? ' settings_saved_visible' : ''}`}
                                    aria-hidden="true"
                                >
                                    <TickIcon />
                                    Saved
                                </span>
                                <span
                                    className="settings_visually_hidden"
                                    role="status"
                                    aria-live="polite"
                                >
                                    {savedVisible ? 'Profile saved' : ''}
                                </span>
                                <PrimaryButton
                                    type="submit"
                                    isLoading={isLoading}
                                    disabled={!isProfileDirty}
                                >
                                    Save
                                </PrimaryButton>
                            </div>
                        </form>
                        <div className="settings_group">
                            <p className="kicker">Privacy</p>
                            <div className="settings_switch">
                                <div className="settings_switch_copy">
                                    <p className="settings_switch_title">
                                        Show email
                                    </p>
                                    <p className="settings_switch_hint">
                                        The address will be visible on the
                                        profile page
                                    </p>
                                </div>
                                <Toggle
                                    checked={privacy.isEmailPublic}
                                    onChange={(value: boolean) =>
                                        void save_privacy(
                                            'isEmailPublic',
                                            value,
                                        )
                                    }
                                    disabled={Boolean(
                                        privacyBusy.isEmailPublic,
                                    )}
                                />
                            </div>
                            <div className="settings_switch">
                                <div className="settings_switch_copy">
                                    <p className="settings_switch_title">
                                        Public saved posts
                                    </p>
                                    <p className="settings_switch_hint">
                                        Visitors of the profile will see saved
                                        posts
                                    </p>
                                </div>
                                <Toggle
                                    checked={privacy.isSavedPostsPublic}
                                    onChange={(value: boolean) =>
                                        void save_privacy(
                                            'isSavedPostsPublic',
                                            value,
                                        )
                                    }
                                    disabled={Boolean(
                                        privacyBusy.isSavedPostsPublic,
                                    )}
                                />
                            </div>
                            <div className="settings_switch">
                                <div className="settings_switch_copy">
                                    <p className="settings_switch_title">
                                        Show last activity
                                    </p>
                                    <p className="settings_switch_hint">
                                        The date and time will be visible on the
                                        profile page
                                    </p>
                                </div>
                                <Toggle
                                    checked={privacy.isLastActivityPublic}
                                    onChange={(value: boolean) =>
                                        void save_privacy(
                                            'isLastActivityPublic',
                                            value,
                                        )
                                    }
                                    disabled={Boolean(
                                        privacyBusy.isLastActivityPublic,
                                    )}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            ),
        },
        {
            title: 'Preferences',
            hint: 'Theme, notifications, app',
            key: 'preferences',
            content: (
                <div className="settings_panel">
                    <div className="settings_stack">
                        <div className="settings_group">
                            <p className="kicker">Appearance</p>
                            <ThemePicker
                                value={themeMode}
                                onChange={setThemeMode}
                            />
                        </div>
                        <div className="settings_group">
                            <p className="kicker">Notifications</p>
                            <div className="settings_switch">
                                <div className="settings_switch_copy">
                                    <p className="settings_switch_title">
                                        Push notifications
                                    </p>
                                    <p className="settings_switch_hint">
                                        {pushSupportState === 'needs-install'
                                            ? 'On iPhone, add Scribo to the Home Screen first, then open it from there'
                                            : pushSupportState === 'unsupported'
                                              ? 'This browser does not support notifications'
                                              : pushDenied
                                                ? 'Blocked in the browser, allow notifications for this site in its settings'
                                                : 'New messages and activity on this device, even when Scribo is closed'}
                                    </p>
                                </div>
                                <Toggle
                                    checked={pushOn}
                                    onChange={
                                        pushSupportState === 'supported' &&
                                        !pushDenied &&
                                        !pushBusy
                                            ? togglePush
                                            : () => undefined
                                    }
                                />
                            </div>
                            {pushSupportState === 'supported' && pushDenied && (
                                <div className="settings_push_blocked">
                                    <p className="settings_push_blocked_title">
                                        Notifications are blocked for this site
                                    </p>
                                    <ol className="settings_push_blocked_steps">
                                        <li>
                                            Click the icon left of the address
                                            bar (lock or settings)
                                        </li>
                                        <li>Set Notifications to Allow</li>
                                        <li>
                                            Come back here, this page updates on
                                            its own
                                        </li>
                                    </ol>
                                    <ActionButton
                                        type="button"
                                        isLoading={pushBusy}
                                        onClick={() => void retryPush()}
                                    >
                                        Enable notifications
                                    </ActionButton>
                                </div>
                            )}
                        </div>
                        {installMode === 'prompt' || installMode === 'ios' ? (
                            <div className="settings_group">
                                <p className="kicker">App</p>
                                <div className="settings_switch">
                                    <div className="settings_switch_copy">
                                        <p className="settings_switch_title">
                                            Install the app
                                        </p>
                                        <p className="settings_switch_hint">
                                            {installMode === 'ios'
                                                ? 'Tap Share in Safari, choose Add to Home Screen, then open Scribo from the new icon. iPhone only offers notifications to an installed app'
                                                : 'Open Scribo in its own window, right from your home screen or desktop'}
                                        </p>
                                    </div>
                                    {installMode === 'prompt' ? (
                                        <ActionButton
                                            type="button"
                                            onClick={() => void install()}
                                        >
                                            Install
                                        </ActionButton>
                                    ) : null}
                                </div>
                            </div>
                        ) : null}
                        {/* Phones have no right column, so the site links
                            that sit there on desktop live here. */}
                        <div className="settings_group settings_group_about">
                            <p className="kicker">About</p>
                            <SiteLinks />
                        </div>
                    </div>
                </div>
            ),
        },
        {
            title: 'Security',
            hint: 'Password and sessions',
            key: 'security',
            content: (
                <div className="settings_panel">
                    <div className="settings_stack">
                        <div className="settings_group">
                            <p className="kicker">Password</p>
                            {changingPassword ? (
                                <form
                                    className="settings_password"
                                    onSubmit={(event: any) => {
                                        event.preventDefault();
                                        save_password();
                                    }}
                                >
                                    <Field
                                        error={errors?.currentPassword ?? null}
                                        title={'Current password'}
                                    >
                                        <InputField
                                            type="password"
                                            autoComplete="current-password"
                                            length={FIELD_LIMITS.password.max}
                                            onChange={(e: any) =>
                                                setPasswordFields({
                                                    ...passwordFields,
                                                    currentPassword:
                                                        e.target.value,
                                                })
                                            }
                                            onFocus={() =>
                                                handleFocus('currentPassword')
                                            }
                                            placeholder="Current password"
                                            value={
                                                passwordFields.currentPassword
                                            }
                                            error={
                                                errors?.currentPassword ?? null
                                            }
                                            disabled={passwordLoading}
                                        />
                                    </Field>
                                    <Field
                                        error={errors?.newPassword ?? null}
                                        title={'New password'}
                                    >
                                        <InputField
                                            type="password"
                                            autoComplete="new-password"
                                            length={FIELD_LIMITS.password.max}
                                            onChange={(e: any) =>
                                                setPasswordFields({
                                                    ...passwordFields,
                                                    newPassword: e.target.value,
                                                })
                                            }
                                            onFocus={() =>
                                                handleFocus('newPassword')
                                            }
                                            placeholder="New password"
                                            value={passwordFields.newPassword}
                                            error={errors?.newPassword ?? null}
                                            disabled={passwordLoading}
                                        />
                                    </Field>
                                    <Field
                                        error={
                                            errors?.newPasswordConfirm ?? null
                                        }
                                        title={'Repeat the new password'}
                                    >
                                        <InputField
                                            type="password"
                                            autoComplete="new-password"
                                            length={FIELD_LIMITS.password.max}
                                            onChange={(e: any) =>
                                                setPasswordFields({
                                                    ...passwordFields,
                                                    newPasswordConfirm:
                                                        e.target.value,
                                                })
                                            }
                                            onFocus={() =>
                                                handleFocus(
                                                    'newPasswordConfirm',
                                                )
                                            }
                                            placeholder="Repeat the new password"
                                            value={
                                                passwordFields.newPasswordConfirm
                                            }
                                            error={
                                                errors?.newPasswordConfirm ??
                                                null
                                            }
                                            disabled={passwordLoading}
                                        />
                                    </Field>
                                    <div className="settings_panel_actions">
                                        <PrimaryButton
                                            type="submit"
                                            isLoading={passwordLoading}
                                        >
                                            Change password
                                        </PrimaryButton>
                                        <ActionButton
                                            type="button"
                                            disabled={passwordLoading}
                                            onClick={closePasswordForm}
                                        >
                                            Cancel
                                        </ActionButton>
                                    </div>
                                </form>
                            ) : (
                                <div className="settings_password_preview">
                                    <InputField
                                        type="password"
                                        value="********"
                                        readOnly
                                        tabIndex={-1}
                                        onChange={() => {}}
                                    />
                                    <ActionButton
                                        type="button"
                                        onClick={openPasswordForm}
                                    >
                                        Change password
                                    </ActionButton>
                                </div>
                            )}
                        </div>
                        <div className="settings_group">
                            <p className="kicker">Sessions</p>
                            <div className="settings_sessions">
                                {sessionsLoading ? (
                                    <p className="settings_sessions_empty">
                                        Loading…
                                    </p>
                                ) : sessions.length === 0 ? (
                                    <p className="settings_sessions_empty">
                                        No active sessions
                                    </p>
                                ) : (
                                    sessions.map((session: any) => (
                                        <div
                                            className="settings_sessions_item app-transition"
                                            key={session._id}
                                        >
                                            <div className="settings_sessions_item_info">
                                                <div className="settings_sessions_item_head">
                                                    <p className="settings_sessions_item_device">
                                                        {session.device}
                                                    </p>
                                                    {session.isCurrent ? (
                                                        <Pill tone="success">
                                                            This session
                                                        </Pill>
                                                    ) : null}
                                                </div>
                                                <div className="settings_sessions_item_meta">
                                                    <span>
                                                        {session.location ||
                                                            '—'}
                                                    </span>
                                                    <span aria-hidden="true">
                                                        ·
                                                    </span>
                                                    <Tooltip
                                                        text={format_date_time(
                                                            session.lastSeen,
                                                        )}
                                                    >
                                                        <span className="settings_sessions_item_time">
                                                            {format_back(
                                                                session.lastSeen,
                                                            ) ||
                                                                format_date_time(
                                                                    session.lastSeen,
                                                                )}
                                                        </span>
                                                    </Tooltip>
                                                </div>
                                            </div>
                                            <DangerButton
                                                type="button"
                                                isLoading={
                                                    endingSessionId ===
                                                    session._id
                                                }
                                                disabled={
                                                    Boolean(endingSessionId) ||
                                                    logoutLoading
                                                }
                                                onClick={() =>
                                                    handleDeleteSession(session)
                                                }
                                            >
                                                End
                                            </DangerButton>
                                        </div>
                                    ))
                                )}
                            </div>
                        </div>
                        <div className="settings_logout app-transition">
                            <DangerButton
                                className="logout_button"
                                type="button"
                                isLoading={logoutLoading}
                                disabled={Boolean(endingSessionId)}
                                onClick={handleLogout}
                            >
                                <LogoutIcon />
                                Log out
                            </DangerButton>
                        </div>
                    </div>
                </div>
            ),
        },
    ];

    const activeSection =
        sectionItems.find((item: any) => item.key === activeKey) ??
        sectionItems[0];

    return (
        <div className="settings">
            <SplitLayout className="settings_split">
                <SplitLayout.Aside>
                    <SideNav variant="section" label="Settings sections">
                        <SideNavList
                            items={sectionItems.map((item: any) => ({
                                key: item.key,
                                label: item.title,
                                hint: item.hint,
                                active: item.key === activeSection.key,
                                onClick: () => selectSection(item.key),
                            }))}
                        />
                    </SideNav>
                </SplitLayout.Aside>

                <SplitLayout.Main
                    key={activeSection.key}
                    className="settings_section"
                >
                    {activeSection.content}
                </SplitLayout.Main>
            </SplitLayout>
        </div>
    );
};
export default Settings;
