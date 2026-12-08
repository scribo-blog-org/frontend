'use client';

import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { getAdminUsers, setVerified, updateRole } from '../../api/users.api';
import { format_back } from '../../utils/format';
import { formatDateTime, formatNumber } from './DashboardParts/format';

import ThreeDotsIcon from '../../assets/svg/three-dots.svg';
import RedirectIcon from '../../assets/svg/redirect.svg';
import VerifiedIcon from '../../assets/svg/verified.svg';

import UserBadge from '../../components/UserBadge/index';
import UserActivityStatus from '../../components/UserActivityStatus/index';
import Tabs from '../../components/Ui/Tabs';
import InputField from '../../components/Ui/InputField';
import Loading from '../../components/Ui/Loading';
import Pagination from '../../components/Ui/Pagination';
import Popup from '../../components/Ui/Popup';
import Tooltip from '../../components/Ui/Tooltip';

import {
    canGiveVerification,
    roleChoices,
    roleIcon,
    roleLabel,
} from './adminRoles';
import { typeOf } from './logTypes';

import '../../components/Ui/Skeleton/Skeleton.scss';
import './Users.scss';

const PAGE_SIZE = 20;

const SORTS = [
    { value: 'activity', label: 'Last active' },
    { value: 'registered', label: 'Newest' },
];

const SummaryItem = ({ label, value }: any) => (
    <div className="admin_users_summary_item">
        <p className="admin_users_summary_label">{label}</p>
        <p className="admin_users_summary_value">
            {value == null ? (
                <span
                    className="admin_users_summary_placeholder"
                    aria-hidden="true"
                />
            ) : (
                formatNumber(value)
            )}
        </p>
    </div>
);

const UsersPage = () => {
    const navigate = useNavigate();
    const { profile, showToast } = useContext(AppContext);

    const [users, setUsers] = useState<any[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [pagesCount, setPagesCount] = useState<any>(0);
    const [page, setPage] = useState<any>(1);
    const [sort, setSort] = useState<any>('activity');
    const [searchText, setSearchText] = useState<any>('');
    const [search, setSearch] = useState<any>('');
    const [isLoading, setIsLoading] = useState<any>(true);
    const requestId = useRef(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            setSearch(searchText.trim());
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchText]);

    const load = useCallback(async () => {
        const current = ++requestId.current;
        setIsLoading(true);
        const result = await getAdminUsers({
            page,
            limit: PAGE_SIZE,
            sort,
            search,
        });
        if (current !== requestId.current) {
            return;
        }
        if (result?.status) {
            setUsers(result.data.items);
            setSummary(result.data.summary);
            setPagesCount(result.data.pagination.pages);
        } else {
            showToast({
                type: 'error',
                message: result?.message || 'Could not load users',
            });
        }
        setIsLoading(false);
    }, [page, sort, search, showToast]);

    useEffect(() => {
        load();
    }, [load]);

    const patchUser = (id: any, fields: any) =>
        setUsers((previous: any[]) =>
            previous.map((user: any) =>
                user._id === id ? { ...user, ...fields } : user,
            ),
        );

    const changeRole = async (user: any, role: string) => {
        const previous = user.role;
        if (role === previous) {
            return;
        }
        patchUser(user._id, { role });
        const result = await updateRole(user._id, role);
        if (result?.status) {
            showToast({
                type: 'success',
                message: `${user.nick_name} is now ${roleLabel(role).toLowerCase()}`,
            });
        } else {
            patchUser(user._id, { role: previous });
            showToast({
                type: 'error',
                message: result?.message || 'Could not change the role',
            });
        }
    };

    const toggleVerified = async (user: any) => {
        const previous = Boolean(user.is_verified);
        const next = !previous;
        patchUser(user._id, { is_verified: next });
        const result = await setVerified(user._id, next);
        if (result?.status) {
            showToast({
                type: 'success',
                message: next
                    ? `${user.nick_name} is verified now`
                    : `Verification removed from ${user.nick_name}`,
            });
        } else {
            patchUser(user._id, { is_verified: previous });
            showToast({
                type: 'error',
                message: result?.message || 'Could not update verification',
            });
        }
    };

    const openLogs = (user: any) =>
        navigate(`/admin-panel?tab=logs&user=${user._id}`);

    const getPopupBody = (user: any) => {
        const sections: any[] = [
            [
                {
                    title: 'Go to profile',
                    icon: <RedirectIcon />,
                    onClick: () => navigate(`/users/${user.nick_name}`),
                },
                {
                    title: 'View logs',
                    icon: <RedirectIcon />,
                    onClick: () => openLogs(user),
                },
            ],
        ];

        if (canGiveVerification(profile)) {
            sections.push([
                {
                    title: user.is_verified
                        ? 'Remove verified badge'
                        : 'Give verified badge',
                    icon: <VerifiedIcon />,
                    onClick: () => toggleVerified(user),
                },
            ]);
        }

        const choices = roleChoices(profile, user);
        if (choices.length) {
            sections.push([
                {
                    type: 'dropdown',
                    title: 'Assign role',
                    icon: roleIcon(user.role),
                    valueLabel: roleLabel(user.role),
                    items: choices.map((role: string) => ({
                        title: roleLabel(role),
                        icon: roleIcon(role),
                        isActive: role === user.role,
                        onClick: () => changeRole(user, role),
                    })),
                },
            ]);
        }

        return sections;
    };

    return (
        <div className="admin_users">
            {/* Always rendered: the cards keep their place while the numbers load. */}
            <div className="admin_users_summary">
                <SummaryItem label="All users" value={summary?.total} />
                <SummaryItem
                    label="Active in 24 hours"
                    value={summary?.active_24h}
                />
                <SummaryItem
                    label="Active in 7 days"
                    value={summary?.active_7d}
                />
                <SummaryItem
                    label="Joined in 7 days"
                    value={summary?.new_7d}
                />
            </div>

            <div className="admin_users_toolbar">
                <InputField
                    type="text"
                    value={searchText}
                    placeholder="Search by nickname or email"
                    onChange={(event: any) => setSearchText(event.target.value)}
                    length={100}
                />
                <Tabs
                    label="Sort users"
                    items={SORTS.map((item: any) => ({
                        key: item.value,
                        title: item.label,
                    }))}
                    activeKey={sort}
                    onChange={(value: any) => {
                        setSort(value);
                        setPage(1);
                    }}
                />
            </div>

            {isLoading && !users.length ? (
                <Loading size={40} />
            ) : (
                <Pagination
                    content={users}
                    page={page - 1}
                    pagesCount={pagesCount}
                    onPageChange={(index: any) => setPage(index + 1)}
                >
                    {(visible: any) =>
                        visible.length ? (
                            <div
                                className={`admin_users_list${isLoading ? ' admin_users_list_loading' : ''}`}
                            >
                                <div
                                    className="admin_users_item admin_users_head"
                                    aria-hidden="true"
                                >
                                    <span>User</span>
                                    <span>Last seen</span>
                                    <span>Last action</span>
                                    <span>Registered</span>
                                    <span className="admin_users_head_spacer" />
                                </div>
                                {visible.map((user: any) => (
                                    <div
                                        className="admin_users_item app-transition"
                                        key={user._id}
                                    >
                                        <div className="admin_users_item_user">
                                            <UserBadge data={user} />
                                        </div>
                                        <div className="admin_users_item_activity">
                                            <UserActivityStatus
                                                user={{
                                                    ...user,
                                                    is_last_activity_public: true,
                                                }}
                                                viewerId={profile?._id}
                                            />
                                        </div>
                                        <div className="admin_users_item_action">
                                            {user.last_action ? (
                                                <>
                                                    <p className="admin_users_item_action_text">
                                                        {
                                                            typeOf(
                                                                user.last_action,
                                                            ).title
                                                        }
                                                    </p>
                                                    <p className="admin_users_item_action_meta">
                                                        {format_back(
                                                            user.last_action
                                                                .date_time,
                                                        )}
                                                        <button
                                                            type="button"
                                                            className="admin_users_item_action_logs"
                                                            onClick={() =>
                                                                openLogs(user)
                                                            }
                                                        >
                                                            View logs
                                                        </button>
                                                    </p>
                                                </>
                                            ) : (
                                                <p className="admin_users_item_action_none">
                                                    No actions yet
                                                </p>
                                            )}
                                        </div>
                                        <p className="admin_users_item_registered">
                                            {formatDateTime(
                                                user.created_date,
                                            )}
                                        </p>
                                        <div className="admin_users_item_actions">
                                            <Tooltip text="More actions">
                                                <Popup
                                                    body={getPopupBody(user)}
                                                >
                                                    <ThreeDotsIcon />
                                                </Popup>
                                            </Tooltip>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : (
                            <p className="admin_users_empty">No users found</p>
                        )
                    }
                </Pagination>
            )}
        </div>
    );
};

export default UsersPage;
