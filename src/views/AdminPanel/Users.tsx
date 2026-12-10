'use client';

import {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import { useNavigate } from '@/navigation';

import { AppContext } from '@/providers/AppProviders';
import { getAdminUsers } from '../../api/users.api';
import { pluralize } from '../../utils/format';
import { formatNumber } from './DashboardParts/format';

import ThreeDotsIcon from '../../assets/svg/three-dots.svg';
import RedirectIcon from '../../assets/svg/redirect.svg';
import SearchIcon from '../../assets/svg/search.svg';
import ChevronDownIcon from '../../assets/svg/chevron-down.svg';
import PeoplesIcon from '../../assets/svg/peoples.svg';

import Loading from '../../components/Ui/Loading';
import Pagination from '../../components/Ui/Pagination';
import Popup from '../../components/Ui/Popup';
import ActionButton from '../../components/Ui/ActionButton';

import AssignRoleForm from './AssignRoleForm';
import UserDrawer from './UserDrawer';
import {
    ROLE_ORDER,
    canManageRoles,
    roleChoices,
    roleIcon,
    roleLabel,
} from './adminRoles';
import {
    PersonAvatar,
    PersonName,
    assignRole,
    formatDate,
    lastSeenLabel,
    roleResultToast,
    usePresence,
} from './adminPeople';
import { typeOf } from './logTypes';

import '../../components/Ui/Skeleton/Skeleton.scss';
import './Users.scss';

const PAGE_SIZE = 20;

const DEFAULT_ORDER: Record<string, 'asc' | 'desc'> = {
    name: 'asc',
    activity: 'desc',
    registered: 'desc',
};

const SortHeader = ({ label, sortKey, sort, onSort, className = '' }: any) => {
    const active = sort.key === sortKey;
    return (
        <span
            role="columnheader"
            className={className}
            aria-sort={
                active
                    ? sort.order === 'asc'
                        ? 'ascending'
                        : 'descending'
                    : 'none'
            }
        >
            <button
                type="button"
                className={`admin_users_sort app-transition${active ? ' admin_users_sort_active' : ''}${
                    active && sort.order === 'asc'
                        ? ' admin_users_sort_asc'
                        : ''
                }`}
                onClick={() => onSort(sortKey)}
            >
                {label}
                <ChevronDownIcon />
            </button>
        </span>
    );
};

const UsersPage = () => {
    const navigate = useNavigate();
    const { profile, showToast, showModalWindow, requestCloseModal } =
        useContext(AppContext);

    const [users, setUsers] = useState<any[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [total, setTotal] = useState<number>(0);
    const [pagesCount, setPagesCount] = useState<number>(0);
    const [page, setPage] = useState<number>(1);
    const [sort, setSort] = useState<{ key: string; order: 'asc' | 'desc' }>({
        key: 'activity',
        order: 'desc',
    });
    const [role, setRole] = useState<string>('');
    const [searchText, setSearchText] = useState<string>('');
    const [search, setSearch] = useState<string>('');
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [selected, setSelected] = useState<Record<string, any>>({});
    const [drawer, setDrawer] = useState<{ user: any; open: boolean }>({
        user: null,
        open: false,
    });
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
            sort: sort.key,
            order: sort.order,
            search,
            roles: role,
        });
        if (current !== requestId.current) {
            return;
        }
        if (result?.status) {
            setUsers(result.data.items);
            setSummary(result.data.summary);
            setTotal(result.data.pagination.total ?? 0);
            setPagesCount(result.data.pagination.pages);
        } else {
            showToast({
                type: 'error',
                message: result?.message || 'Could not load users',
            });
        }
        setIsLoading(false);
    }, [page, sort, search, role, showToast]);

    useEffect(() => {
        load();
    }, [load]);

    const ids = useMemo(() => {
        const list = users.map((user: any) => String(user._id));
        if (drawer.user) {
            list.push(String(drawer.user._id));
        }
        return list;
    }, [users, drawer.user]);
    const presence = usePresence(ids);

    const patchUsers = (changes: Record<string, any>) => {
        const apply = (user: any) =>
            user && changes[user._id]
                ? { ...user, ...changes[user._id] }
                : user;
        setUsers((previous: any[]) => previous.map(apply));
        setSelected((previous) => {
            const next: Record<string, any> = {};
            Object.entries(previous).forEach(([id, user]) => {
                next[id] = apply(user);
            });
            return next;
        });
        setDrawer((previous) => ({ ...previous, user: apply(previous.user) }));
    };

    const patchUser = (id: string, fields: any) => patchUsers({ [id]: fields });

    const applyRole = (done: any[]) =>
        patchUsers(
            Object.fromEntries(
                done.map((user: any) => [user._id, { role: user.role }]),
            ),
        );

    const changeRole = async (user: any, next: string) => {
        if (next === user.role) {
            return;
        }
        const result = await assignRole([user], next);
        applyRole(result.done);
        showToast(roleResultToast(result, next));
    };

    const openAssignRole = (targets: any[]) =>
        showModalWindow({
            title: 'Assign role',
            subtitle:
                targets.length === 1
                    ? targets[0].nick_name
                    : `${targets.length} people`,
            icon: <PeoplesIcon />,
            size: 'small',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <AssignRoleForm
                    users={targets}
                    profile={profile}
                    onDone={(done: any[]) => {
                        applyRole(done);
                        if (targets.length > 1) {
                            setSelected({});
                        }
                    }}
                    onClose={requestCloseModal}
                />
            ),
        });

    const sortBy = (key: string) => {
        setSort((current) =>
            current.key === key
                ? {
                      key,
                      order: current.order === 'asc' ? 'desc' : 'asc',
                  }
                : { key, order: DEFAULT_ORDER[key] },
        );
        setPage(1);
    };

    const pickRole = (next: string) => {
        setRole(next);
        setPage(1);
    };

    const toggleSelected = (user: any) =>
        setSelected((previous) => {
            const next = { ...previous };
            if (next[user._id]) {
                delete next[user._id];
            } else {
                next[user._id] = user;
            }
            return next;
        });

    const allSelected =
        users.length > 0 && users.every((user: any) => selected[user._id]);

    const toggleAll = () =>
        setSelected((previous) => {
            const next = { ...previous };
            users.forEach((user: any) => {
                if (allSelected) {
                    delete next[user._id];
                } else {
                    next[user._id] = user;
                }
            });
            return next;
        });

    const selectedUsers = Object.values(selected);
    const manageable = canManageRoles(profile);

    const openUser = (user: any) => setDrawer({ user, open: true });

    const getPopupBody = (user: any) => {
        const sections: any[] = [
            [
                {
                    title: 'Open profile',
                    icon: <RedirectIcon />,
                    onClick: () => navigate(`/users/${user.nick_name}`),
                },
            ],
        ];

        const choices = roleChoices(profile, user);
        if (choices.length) {
            sections.push([
                {
                    type: 'dropdown',
                    title: 'Assign role',
                    icon: roleIcon(user.role),
                    valueLabel: roleLabel(user.role),
                    items: choices.map((item: string) => ({
                        title: roleLabel(item),
                        icon: roleIcon(item),
                        isActive: item === user.role,
                        onClick: () => changeRole(user, item),
                    })),
                },
            ]);
        }

        return sections;
    };

    const roleFilterBody = [
        [
            {
                title: 'Any',
                isActive: role === '',
                onClick: () => pickRole(''),
            },
        ],
        ROLE_ORDER.map((item: string) => ({
            title: roleLabel(item),
            icon: roleIcon(item),
            isActive: role === item,
            onClick: () => pickRole(item),
        })),
    ];

    const filtered = Boolean(search || role);

    return (
        <div className="admin_users">
            <header className="admin_section_head">
                <div className="admin_section_head_copy">
                    <h2 className="admin_section_title">Users</h2>
                    {/* Keeps its line while the numbers load, so nothing jumps. */}
                    <p className="admin_section_subtitle">
                        {summary ? (
                            <>
                                {formatNumber(summary.total)}{' '}
                                {pluralize(summary.total, 'user', 'users')},{' '}
                                {formatNumber(summary.active_7d)} active this
                                week, {formatNumber(summary.new_7d)} new.
                                {filtered ? (
                                    <span className="admin_users_found">
                                        {' '}
                                        {formatNumber(total)} found.
                                    </span>
                                ) : null}
                            </>
                        ) : (
                            <span className="skeleton admin_section_subtitle_skeleton" />
                        )}
                    </p>
                </div>
            </header>

            <div className="admin_users_toolbar">
                <label className="admin_users_search app-transition">
                    <SearchIcon />
                    <input
                        type="search"
                        value={searchText}
                        placeholder="Nickname or email"
                        maxLength={100}
                        aria-label="Search by nickname or email"
                        onChange={(event: any) =>
                            setSearchText(event.target.value)
                        }
                    />
                </label>
                <Popup body={roleFilterBody}>
                    <button type="button" className="admin_select_trigger">
                        <span className="admin_select_trigger_prefix">
                            Role
                        </span>
                        {role ? roleLabel(role) : 'Any'}
                        <ChevronDownIcon />
                    </button>
                </Popup>
            </div>

            <div
                className={`admin_users_bulk${selectedUsers.length ? ' admin_users_bulk_visible' : ''}`}
                aria-hidden={!selectedUsers.length}
                inert={!selectedUsers.length}
            >
                <div className="admin_users_bulk_inner">
                    <span className="admin_users_bulk_count">
                        {selectedUsers.length} selected
                    </span>
                    {manageable ? (
                        <ActionButton
                            size="sm"
                            onClick={() => openAssignRole(selectedUsers)}
                        >
                            Assign role
                        </ActionButton>
                    ) : null}
                    <ActionButton size="sm" onClick={() => setSelected({})}>
                        Clear
                    </ActionButton>
                </div>
            </div>

            {isLoading && !users.length && !summary ? (
                <Loading size={40} />
            ) : (
                <Pagination
                    content={users}
                    page={page - 1}
                    pagesCount={pagesCount}
                    onPageChange={(index: any) => setPage(index + 1)}
                >
                    {(visible: any) => (
                        <div
                            className={`admin_users_table${isLoading ? ' admin_users_table_loading' : ''}`}
                            role="table"
                            aria-label="Users"
                        >
                            <div
                                className="admin_users_row admin_users_head"
                                role="row"
                            >
                                <span
                                    role="columnheader"
                                    className="admin_users_cell_check"
                                >
                                    <input
                                        type="checkbox"
                                        className="admin_users_checkbox"
                                        checked={allSelected}
                                        disabled={!users.length}
                                        aria-label="Select all on this page"
                                        onChange={toggleAll}
                                    />
                                </span>
                                <SortHeader
                                    label="User"
                                    sortKey="name"
                                    sort={sort}
                                    onSort={sortBy}
                                />
                                <span
                                    role="columnheader"
                                    className="admin_users_cell_role"
                                >
                                    Role
                                </span>
                                <SortHeader
                                    label="Last seen"
                                    sortKey="activity"
                                    sort={sort}
                                    onSort={sortBy}
                                />
                                <span
                                    role="columnheader"
                                    className="admin_users_cell_action"
                                >
                                    Last action
                                </span>
                                <SortHeader
                                    label="Registered"
                                    sortKey="registered"
                                    sort={sort}
                                    onSort={sortBy}
                                    className="admin_users_cell_registered"
                                />
                                <span
                                    role="columnheader"
                                    aria-label="Actions"
                                />
                            </div>
                            {visible.length ? (
                                visible.map((user: any) => {
                                    const online = Boolean(
                                        presence[user._id]?.online,
                                    );
                                    const seenAt =
                                        presence[user._id]?.at ??
                                        user.last_activity_at;
                                    return (
                                        <div
                                            key={user._id}
                                            role="row"
                                            tabIndex={0}
                                            className={`admin_users_row admin_users_item app-transition${
                                                selected[user._id]
                                                    ? ' admin_users_item_selected'
                                                    : ''
                                            }`}
                                            onClick={() => openUser(user)}
                                            onKeyDown={(event: any) => {
                                                if (
                                                    event.target ===
                                                        event.currentTarget &&
                                                    (event.key === 'Enter' ||
                                                        event.key === ' ')
                                                ) {
                                                    event.preventDefault();
                                                    openUser(user);
                                                }
                                            }}
                                        >
                                            <span
                                                role="cell"
                                                className="admin_users_cell_check"
                                                onClick={(event: any) =>
                                                    event.stopPropagation()
                                                }
                                            >
                                                <input
                                                    type="checkbox"
                                                    className="admin_users_checkbox"
                                                    checked={Boolean(
                                                        selected[user._id],
                                                    )}
                                                    aria-label={`Select ${user.nick_name}`}
                                                    onChange={() =>
                                                        toggleSelected(user)
                                                    }
                                                />
                                            </span>
                                            <span
                                                role="cell"
                                                className="admin_users_cell_user"
                                            >
                                                <PersonAvatar
                                                    user={user}
                                                    online={online}
                                                    size="sm"
                                                />
                                                <PersonName user={user} />
                                            </span>
                                            <span
                                                role="cell"
                                                className="admin_users_cell_role"
                                            >
                                                {roleIcon(user.role)}
                                                <span>
                                                    {roleLabel(user.role)}
                                                </span>
                                            </span>
                                            <span
                                                role="cell"
                                                className="admin_users_cell_seen"
                                            >
                                                {lastSeenLabel(seenAt, online)}
                                            </span>
                                            <span
                                                role="cell"
                                                className="admin_users_cell_action"
                                            >
                                                {user.last_action
                                                    ? typeOf(user.last_action)
                                                          .title
                                                    : '—'}
                                            </span>
                                            <span
                                                role="cell"
                                                className="admin_users_cell_registered"
                                            >
                                                {formatDate(user.created_date)}
                                            </span>
                                            <span
                                                role="cell"
                                                className="admin_users_cell_more"
                                                onClick={(event: any) =>
                                                    event.stopPropagation()
                                                }
                                            >
                                                <Popup
                                                    body={getPopupBody(user)}
                                                >
                                                    <button
                                                        type="button"
                                                        className="admin_users_more app-transition"
                                                        aria-label={`Actions for ${user.nick_name}`}
                                                    >
                                                        <ThreeDotsIcon />
                                                    </button>
                                                </Popup>
                                            </span>
                                        </div>
                                    );
                                })
                            ) : (
                                <p className="admin_users_empty">
                                    {isLoading ? '' : 'No users found'}
                                </p>
                            )}
                        </div>
                    )}
                </Pagination>
            )}

            <UserDrawer
                user={drawer.user}
                open={drawer.open}
                online={Boolean(
                    drawer.user && presence[drawer.user._id]?.online,
                )}
                onClose={() =>
                    setDrawer((previous) => ({ ...previous, open: false }))
                }
                onAssignRole={(user: any) => openAssignRole([user])}
                onPatch={patchUser}
            />
        </div>
    );
};

export default UsersPage;
