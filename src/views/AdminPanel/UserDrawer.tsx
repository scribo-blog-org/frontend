'use client';

import { useContext, useEffect, useState } from 'react';
import { useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { getUserLogs } from '../../api/logs.api';
import { setVerified } from '../../api/users.api';
import { format_time } from '../../utils/format';

import UserBadge from '../../components/UserBadge';
import Drawer from '../../components/Ui/Drawer';
import ActionButton from '../../components/Ui/ActionButton';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import ConfirmDialog from '../../components/Ui/ConfirmDialog';
import Detail from './Detail';
import VerifiedIcon from '../../assets/svg/verified.svg';

import {
    canGiveVerification,
    roleChoices,
    roleIcon,
    roleLabel,
} from './adminRoles';
import { formatNumber } from './DashboardParts/format';
import { typeOf } from './logTypes';
import { formatDate, lastSeenLabel } from './adminPeople';

const LOG_PREVIEW = 5;

const logNote = (log: any) => {
    const data = log.data || {};
    if (data.method) {
        return data.method === 'google' ? 'Google' : 'Password';
    }
    return (
        data.post_title ||
        data.comment_text ||
        data.target_nick ||
        data.title ||
        ''
    );
};

const logTime = (value: any) => {
    const date = new Date(value);
    return date.toDateString() === new Date().toDateString()
        ? format_time(value)
        : formatDate(value);
};

const UserDrawer = ({
    user,
    open,
    online,
    onClose,
    onAssignRole,
    onPatch,
}: any) => {
    const navigate = useNavigate();
    const { profile, showToast } = useContext(AppContext);
    // Keyed by user, so another user's events never show while new ones load.
    const [loaded, setLoaded] = useState<{ userId: string; items: any[] }>({
        userId: '',
        items: [],
    });
    // `give` stays set while the dialog fades out, so its text does not change.
    const [verify, setVerify] = useState({ open: false, give: true });
    const userId = user?._id;

    useEffect(() => {
        if (!open || !userId) {
            return;
        }
        let cancelled = false;
        getUserLogs(userId, LOG_PREVIEW).then((result: any) => {
            if (!cancelled) {
                setLoaded({
                    userId,
                    items: result?.status ? result.data?.items || [] : [],
                });
            }
        });
        return () => {
            cancelled = true;
        };
    }, [open, userId]);

    if (!user) {
        return null;
    }

    const logs = loaded.userId === userId ? loaded.items : null;

    const choices = roleChoices(profile, user);
    const lastAction = user.last_action;

    const applyVerified = async () => {
        const next = verify.give;
        setVerify({ open: false, give: next });
        onPatch(user._id, { is_verified: next });
        const result = await setVerified(user._id, next);
        if (result?.status) {
            showToast({
                type: 'success',
                message: next
                    ? `${user.nick_name} is verified now`
                    : `Verification removed from ${user.nick_name}`,
            });
        } else {
            onPatch(user._id, { is_verified: !next });
            showToast({
                type: 'error',
                message: result?.message || 'Could not update verification',
            });
        }
    };

    const openLogs = () => {
        onClose();
        navigate(`/admin-panel?tab=logs&user=${user._id}`);
    };

    return (
        <Drawer
            open={open}
            onClose={onClose}
            title="User"
            size="medium"
            className="admin_user_drawer"
            footer={
                <>
                    <ActionButton
                        onClick={() => navigate(`/users/${user.nick_name}`)}
                    >
                        Open profile
                    </ActionButton>
                    {choices.length ? (
                        <PrimaryButton onClick={() => onAssignRole(user)}>
                            Assign role
                        </PrimaryButton>
                    ) : null}
                </>
            }
        >
            <UserBadge
                data={user}
                meta={user.email}
                size={56}
                online={online}
                asLink={false}
                hoverCard={false}
            />

            <div className="admin_details">
                <Detail label="Role">
                    <span className="admin_user_drawer_role">
                        {roleIcon(user.role)}
                        {roleLabel(user.role)}
                    </span>
                </Detail>
                <Detail label="Last seen">
                    {lastSeenLabel(user.last_activity_at, online)}
                </Detail>
                <Detail label="Last action">
                    {lastAction ? typeOf(lastAction).text(lastAction) : '—'}
                </Detail>
                <Detail label="Registered">
                    {formatDate(user.created_date)}
                </Detail>
                <Detail label="Content">
                    {formatNumber(user.posts_count)} posts,{' '}
                    {formatNumber(user.comments_count)} comments
                </Detail>
                <Detail label="Followers">
                    {formatNumber(user.followers_count)}
                </Detail>
                {canGiveVerification(profile) ? (
                    <Detail label="Verified">
                        <span className="admin_user_drawer_verified">
                            {user.is_verified ? 'Yes' : 'No'}
                            <ActionButton
                                size="sm"
                                onClick={() =>
                                    setVerify({
                                        open: true,
                                        give: !user.is_verified,
                                    })
                                }
                            >
                                {user.is_verified
                                    ? 'Remove verification'
                                    : 'Verify'}
                            </ActionButton>
                        </span>
                    </Detail>
                ) : null}
            </div>

            <section className="admin_user_drawer_logs">
                <div className="admin_user_drawer_logs_head">
                    <h4>In the logs</h4>
                    <button
                        type="button"
                        className="admin_user_drawer_link app-transition"
                        onClick={openLogs}
                    >
                        All logs
                    </button>
                </div>
                {logs === null ? (
                    <div className="admin_user_drawer_logs_list" aria-busy>
                        {Array.from({ length: 2 }, (_, index) => (
                            <div
                                key={index}
                                className="admin_user_drawer_log admin_user_drawer_log_skeleton"
                            >
                                <span className="skeleton" />
                                <span className="skeleton" />
                            </div>
                        ))}
                    </div>
                ) : logs.length ? (
                    <div className="admin_user_drawer_logs_list">
                        {logs.map((log: any) => {
                            const note = logNote(log);
                            return (
                                <div
                                    key={log._id}
                                    className="admin_user_drawer_log"
                                >
                                    <div className="admin_user_drawer_log_copy">
                                        <p className="admin_user_drawer_log_title">
                                            {typeOf(log).text(log)}
                                        </p>
                                        {note ? (
                                            <p className="admin_user_drawer_log_note">
                                                {note}
                                            </p>
                                        ) : null}
                                    </div>
                                    <span className="admin_user_drawer_log_time">
                                        {logTime(log.date_time)}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <p className="admin_user_drawer_empty">No events yet</p>
                )}
            </section>

            <ConfirmDialog
                open={verify.open}
                tone={verify.give ? 'primary' : 'danger'}
                icon={
                    verify.give ? (
                        <VerifiedIcon className="verified-icon" />
                    ) : undefined
                }
                title={
                    verify.give
                        ? `Verify ${user.nick_name}?`
                        : `Remove verification from ${user.nick_name}?`
                }
                text={
                    verify.give
                        ? 'The verified mark will show next to the name everywhere.'
                        : 'The verified mark will disappear everywhere.'
                }
                cancelLabel="Cancel"
                confirmLabel={verify.give ? 'Verify' : 'Remove'}
                onCancel={() =>
                    setVerify((current) => ({ ...current, open: false }))
                }
                onConfirm={applyVerified}
            />
        </Drawer>
    );
};

export default UserDrawer;
