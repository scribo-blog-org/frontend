'use client';

import {
    useCallback,
    useContext,
    useEffect,
    useMemo,
    useRef,
    useState,
} from 'react';

import { AppContext } from '@/providers/AppProviders';
import { useSearchParams } from '@/navigation';
import { getAdminUsers } from '../../api/users.api';
import { pluralize } from '../../utils/format';
import { formatNumber } from './DashboardParts/format';

import CrossIcon from '../../assets/svg/cross-icon.svg';
import SearchIcon from '../../assets/svg/search.svg';

import UserBadge from '../../components/UserBadge';
import { PageToolbar } from '../../components/TabsPage/toolbar';
import ActionButton from '../../components/Ui/ActionButton';
import Pagination from '../../components/Ui/Pagination';
import DataTable from '../../components/Ui/DataTable';
import type { DataTableColumn } from '../../components/Ui/DataTable';
import InputField from '../../components/Ui/InputField';
import MultiSelect from '../../components/Ui/MultiSelect';
import { Pill } from '../../components/Ui/Panel';
import SearchSelect from '../../components/Ui/SearchSelect';

import UserDrawer from './UserDrawer';
import { ROLE_ORDER, roleIcon, roleLabel } from './adminRoles';
import { formatDate, lastSeenLabel, usePresence } from './adminPeople';
import { typeOf } from './logTypes';

import { Skeleton, UserSkeleton } from '../../components/Ui/Skeleton';
import './Users.scss';

const PAGE_SIZE = 20;

const DEFAULT_ORDER: Record<string, 'asc' | 'desc'> = {
    name: 'asc',
    activity: 'desc',
    registered: 'desc',
    role: 'desc',
    posts: 'desc',
    followers: 'desc',
};

const ROLE_OPTIONS = ROLE_ORDER.map((role) => ({
    value: role,
    label: roleLabel(role),
    icon: <span className="admin_users_role_icon">{roleIcon(role)}</span>,
}));

const VERIFIED_OPTIONS = [
    { value: 'true', label: 'Verified' },
    { value: 'false', label: 'Not verified' },
];

const ACTIVE_OPTIONS = [
    { value: '1', label: 'Active in 24 hours' },
    { value: '7', label: 'Active in 7 days' },
    { value: '30', label: 'Active in 30 days' },
    { value: 'idle', label: 'Inactive for 30 days' },
];

const REGISTERED_OPTIONS = [
    { value: '7', label: 'Registered in 7 days' },
    { value: '30', label: 'Registered in 30 days' },
    { value: '365', label: 'Registered in a year' },
];

type Filters = {
    roles: string[];
    verified: string;
    active: string;
    registered: string;
};

const NO_FILTERS: Filters = {
    roles: [],
    verified: '',
    active: '',
    registered: '',
};

const DEFAULT_SORT = 'activity';

// Unknown values in the address are ignored.
const readUrl = (source: URLSearchParams) => {
    // Right after a tab switch the address still belongs to the other tab.
    const params =
        source.get('tab') === 'users' ? source : new URLSearchParams();
    const option = (key: string, options: { value: string }[]) =>
        options.find((item) => item.value === params.get(key))?.value ?? '';
    const sortKey = params.get('sort') ?? '';
    const key = Object.hasOwn(DEFAULT_ORDER, sortKey) ? sortKey : DEFAULT_SORT;
    const order = params.get('order');
    const page = Number(params.get('page'));

    return {
        search: (params.get('search') ?? '').slice(0, 100),
        page: Number.isInteger(page) && page > 0 ? page : 1,
        sort: {
            key,
            order:
                order === 'asc' || order === 'desc'
                    ? order
                    : DEFAULT_ORDER[key],
        },
        filters: {
            roles: (params.get('roles') ?? '')
                .split(',')
                .filter((role) => ROLE_ORDER.includes(role)),
            verified: option('verified', VERIFIED_OPTIONS),
            active: option('active', ACTIVE_OPTIONS),
            registered: option('registered', REGISTERED_OPTIONS),
        } as Filters,
    };
};

const UsersPage = () => {
    const { showToast } = useContext(AppContext);
    const [params] = useSearchParams();
    const [initial] = useState(() => readUrl(params));

    const [users, setUsers] = useState<any[]>([]);
    const [summary, setSummary] = useState<any>(null);
    const [total, setTotal] = useState<number>(0);
    const [pagesCount, setPagesCount] = useState<number>(0);
    const [page, setPage] = useState<number>(initial.page);
    const [sort, setSort] = useState<{ key: string; order: 'asc' | 'desc' }>(
        initial.sort,
    );
    const [filters, setFilters] = useState<Filters>(initial.filters);
    const [searchText, setSearchText] = useState<string>(initial.search);
    const [search, setSearch] = useState<string>(initial.search);
    const [isLoading, setIsLoading] = useState<boolean>(true);
    const [drawer, setDrawer] = useState<{ user: any; open: boolean }>({
        user: null,
        open: false,
    });
    const requestId = useRef(0);

    useEffect(() => {
        const next = searchText.trim();
        if (next === search) {
            return;
        }
        const timer = setTimeout(() => {
            setSearch(next);
            setPage(1);
        }, 300);
        return () => clearTimeout(timer);
    }, [searchText, search]);

    // The address keeps the view, so a reload or "back" returns to it.
    useEffect(() => {
        const url = new URL(window.location.href);
        const query = url.searchParams;
        if (query.get('tab') !== 'users') {
            return;
        }
        const values = {
            search,
            roles: filters.roles.join(','),
            verified: filters.verified,
            active: filters.active,
            registered: filters.registered,
            sort: sort.key === DEFAULT_SORT ? '' : sort.key,
            order: sort.order === DEFAULT_ORDER[sort.key] ? '' : sort.order,
            page: page > 1 ? String(page) : '',
        };
        for (const [key, value] of Object.entries(values)) {
            if (value) {
                query.set(key, value);
            } else {
                query.delete(key);
            }
        }
        if (url.href !== window.location.href) {
            window.history.replaceState(window.history.state, '', url);
        }
    }, [search, filters, sort, page]);

    const load = useCallback(async () => {
        const current = ++requestId.current;
        setIsLoading(true);
        const result = await getAdminUsers({
            page,
            limit: PAGE_SIZE,
            sort: sort.key,
            order: sort.order,
            search,
            ...filters,
            roles: filters.roles.join(','),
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
    }, [page, sort, search, filters, showToast]);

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

    const patchUser = (id: string, fields: any) => {
        const apply = (user: any) =>
            user?._id === id ? { ...user, ...fields } : user;
        setUsers((previous: any[]) => previous.map(apply));
        setDrawer((previous) => ({ ...previous, user: apply(previous.user) }));
    };

    const sortBy = (next: { key: string; order: 'asc' | 'desc' }) => {
        setSort(next);
        setPage(1);
    };

    const pickFilter = (next: Partial<Filters>) => {
        setFilters((previous) => ({ ...previous, ...next }));
        setPage(1);
    };

    const resetFilters = () => {
        setSearchText('');
        setSearch('');
        setFilters(NO_FILTERS);
        setPage(1);
    };

    const openUser = (user: any) => setDrawer({ user, open: true });

    const filtered = Boolean(
        search ||
        filters.roles.length ||
        filters.verified ||
        filters.active ||
        filters.registered,
    );

    const columns: DataTableColumn<any>[] = [
        {
            key: 'name',
            header: 'User',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.name,
            width: 'minmax(0, 1.4fr)',
            skeleton: <UserSkeleton />,
            render: (user) => (
                <UserBadge
                    data={user}
                    online={Boolean(presence[user._id]?.online)}
                />
            ),
        },
        {
            key: 'role',
            header: 'Role',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.role,
            width: 'minmax(0, 1.4fr)',
            mobileWidth: null,
            render: (user) => (
                <Pill icon={roleIcon(user.role)}>{roleLabel(user.role)}</Pill>
            ),
        },
        {
            key: 'activity',
            header: 'Last seen',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.activity,
            width: 'minmax(92px, 0.9fr)',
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
            width: 'minmax(0, 1fr)',
            mobileWidth: null,
            className: 'admin_users_cell_strong',
            render: (user) =>
                user.last_action ? typeOf(user.last_action).title : '—',
        },
        {
            key: 'posts',
            header: 'Posts',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.posts,
            width: 'minmax(48px, 0.5fr)',
            mobileWidth: null,
            render: (user) => formatNumber(user.posts_count),
        },
        {
            key: 'followers',
            header: 'Followers',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.followers,
            width: 'minmax(68px, 0.6fr)',
            mobileWidth: null,
            render: (user) => formatNumber(user.followers_count),
        },
        {
            key: 'registered',
            header: 'Registered',
            sortable: true,
            defaultOrder: DEFAULT_ORDER.registered,
            width: 'minmax(92px, 0.9fr)',
            mobileWidth: null,
            render: (user) => formatDate(user.created_date),
        },
    ];

    return (
        <div className="admin_users">
            <PageToolbar>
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
                            onClear={() => setSearchText('')}
                        />
                    </div>
                    <SearchSelect
                        className="admin_users_filter"
                        options={VERIFIED_OPTIONS}
                        value={filters.verified}
                        placeholder="Any verification"
                        onChange={(verified: string) =>
                            pickFilter({ verified })
                        }
                    />
                    <SearchSelect
                        className="admin_users_filter"
                        options={ACTIVE_OPTIONS}
                        value={filters.active}
                        placeholder="Any activity"
                        onChange={(active: string) => pickFilter({ active })}
                    />
                    <SearchSelect
                        className="admin_users_filter"
                        options={REGISTERED_OPTIONS}
                        value={filters.registered}
                        placeholder="Any registration"
                        onChange={(registered: string) =>
                            pickFilter({ registered })
                        }
                    />
                    <div className="admin_users_toolbar_roles">
                        <MultiSelect
                            singleLine
                            options={ROLE_OPTIONS}
                            value={filters.roles}
                            placeholder="Any role"
                            onChange={(roles: string[]) =>
                                pickFilter({ roles })
                            }
                        />
                        {filtered ? (
                            <ActionButton
                                variant="quiet"
                                onClick={resetFilters}
                            >
                                <CrossIcon />
                                Reset
                            </ActionButton>
                        ) : null}
                    </div>
                </div>
            </PageToolbar>

            {/* Keeps its line while the numbers load, so nothing jumps. */}
            <p className="admin_section_subtitle">
                {summary ? (
                    <>
                        {formatNumber(summary.total)}{' '}
                        {pluralize(summary.total, 'user', 'users')},{' '}
                        {formatNumber(summary.active_7d)} active this week,{' '}
                        {formatNumber(summary.new_7d)} new.
                        {filtered ? (
                            <span className="admin_users_found">
                                {' '}
                                {formatNumber(total)} found.
                            </span>
                        ) : null}
                    </>
                ) : (
                    <Skeleton
                        className="admin_section_subtitle_skeleton"
                        width={260}
                        height={12}
                    />
                )}
            </p>

            <Pagination
                scrollToTop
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
                        skeletonRows={PAGE_SIZE}
                        empty="No users found"
                        onRowClick={openUser}
                    />
                )}
            </Pagination>

            <UserDrawer
                user={drawer.user}
                open={drawer.open}
                online={Boolean(
                    drawer.user && presence[drawer.user._id]?.online,
                )}
                onClose={() =>
                    setDrawer((previous) => ({ ...previous, open: false }))
                }
                onPatch={patchUser}
            />
        </div>
    );
};

export default UsersPage;
