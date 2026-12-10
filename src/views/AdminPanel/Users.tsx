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
import PeoplesIcon from '../../assets/svg/peoples.svg';

import Loading from '../../components/Ui/Loading';
import Pagination from '../../components/Ui/Pagination';
import Popup from '../../components/Ui/Popup';
import ActionButton from '../../components/Ui/ActionButton';
import Checkbox from '../../components/Ui/Checkbox';
import DataTable from '../../components/Ui/DataTable';
import type { DataTableColumn } from '../../components/Ui/DataTable';
import InputField from '../../components/Ui/InputField';
import SearchSelect from '../../components/Ui/SearchSelect';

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
    PersonCell,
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
    const [roles, setRoles] = useState<string[]>([]);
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
            roles: roles.join(','),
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
    }, [page, sort, search, roles, showToast]);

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

    const sortBy = (next: { key: string; order: 'asc' | 'desc' }) => {
        setSort(next);
        setPage(1);
    };

    const pickRoles = (next: string[]) => {
        setRoles(next);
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

    const roleOptions = ROLE_ORDER.map((item: string) => ({
        value: item,
        label: roleLabel(item),
        render: () => (
            <>
                <span className="admin_users_role_option_icon">
                    {roleIcon(item)}
                </span>
                <p>{roleLabel(item)}</p>
            </>
        ),
    }));

    const filtered = Boolean(search || roles.length);

    const columns: DataTableColumn<any>[] = [
        {
            key: 'select',
            width: '20px',
            interactive: true,
            header: (
                <Checkbox
                    checked={allSelected}
                    disabled={!users.length}
                    aria-label="Select all on this page"
                    onChange={toggleAll}
                />
            ),
            render: (user) => (
                <Checkbox
                    checked={Boolean(selected[user._id])}
                    aria-label={`Select ${user.nick_name}`}
                    onChange={() => toggleSelected(user)}
                />
            ),
        },
        {
            key: 'name',
            header: 'User',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.name,
            width: 'minmax(0, 1.4fr)',
            className: 'admin_users_cell_user',
            render: (user) => (
                <PersonCell
                    user={user}
                    online={Boolean(presence[user._id]?.online)}
                    size="sm"
                />
            ),
        },
        {
            key: 'role',
            header: 'Role',
            width: 'minmax(0, 1.4fr)',
            mobileWidth: null,
            className: 'admin_users_cell_role',
            render: (user) => (
                <>
                    {roleIcon(user.role)}
                    <span>{roleLabel(user.role)}</span>
                </>
            ),
        },
        {
            key: 'activity',
            header: 'Last seen',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.activity,
            width: 'minmax(0, 0.9fr)',
            mobileWidth: 'auto',
            className: 'admin_users_cell_strong',
            render: (user) =>
                lastSeenLabel(
                    presence[user._id]?.at ?? user.last_activity_at,
                    Boolean(presence[user._id]?.online),
                ),
        },
        {
            key: 'action',
            header: 'Last action',
            width: 'minmax(0, 1.2fr)',
            mobileWidth: null,
            className: 'admin_users_cell_strong',
            render: (user) =>
                user.last_action ? typeOf(user.last_action).title : '—',
        },
        {
            key: 'registered',
            header: 'Registered',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.registered,
            width: 'minmax(0, 0.9fr)',
            mobileWidth: null,
            render: (user) => formatDate(user.created_date),
        },
        {
            key: 'more',
            ariaLabel: 'Actions',
            width: '28px',
            align: 'end',
            interactive: true,
            render: (user) => (
                <Popup body={getPopupBody(user)}>
                    <button
                        type="button"
                        className="admin_users_more app-transition"
                        aria-label={`Actions for ${user.nick_name}`}
                    >
                        <ThreeDotsIcon />
                    </button>
                </Popup>
            ),
        },
    ];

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
                <div className="admin_users_search">
                    <InputField
                        type="search"
                        icon={<SearchIcon />}
                        value={searchText}
                        placeholder="Nickname or email"
                        length={100}
                        aria-label="Search by nickname or email"
                        onChange={(event: any) =>
                            setSearchText(event.target.value)
                        }
                    />
                </div>
                <SearchSelect
                    className="admin_users_roles"
                    multiple="pinned"
                    options={roleOptions}
                    value={roles}
                    placeholder="Any role"
                    onChange={pickRoles}
                />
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
                        <DataTable
                            ariaLabel="Users"
                            columns={columns}
                            rows={visible}
                            rowKey={(user: any) => String(user._id)}
                            sort={sort}
                            onSort={sortBy}
                            manualSort
                            loading={isLoading}
                            empty="No users found"
                            onRowClick={openUser}
                            isRowSelected={(user: any) =>
                                Boolean(selected[user._id])
                            }
                        />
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
