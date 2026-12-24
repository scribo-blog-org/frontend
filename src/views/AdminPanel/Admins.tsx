'use client';

import { useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';
import { getAdminUsers } from '../../api/users.api';

import PlusIcon from '../../assets/svg/plus-icon.svg';
import AdminsIcon from '../../assets/svg/protected-icon.svg';
import SearchIcon from '../../assets/svg/search.svg';
import UserBadge from '../../components/UserBadge';
import { PageToolbar } from '../../components/TabsPage/toolbar';
import DangerButton from '../../components/Ui/DangerButton';
import DataTable from '../../components/Ui/DataTable';
import type { DataTableColumn } from '../../components/Ui/DataTable';
import { Pill } from '../../components/Ui/Panel';
import { Skeleton, UserSkeleton } from '../../components/Ui/Skeleton';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import ActionButton from '../../components/Ui/ActionButton';
import EmptyState from '../../components/Ui/EmptyState';
import InputField from '../../components/Ui/InputField';
import Loading from '../../components/Ui/Loading';
import ModalFooter from '../../components/Ui/ModalFooter';

import {
    ROLE_ORDER,
    canManageRoles,
    roleChoices,
    roleDescription,
    roleIcon,
    roleLabel,
} from './adminRoles';
import {
    RoleRadioGroup,
    assignRole,
    lastSeenLabel,
    roleResultToast,
    usePresence,
} from './adminPeople';

import './Admins.scss';

const STAFF_LIMIT = 50;
const STAFF_ROLES = ROLE_ORDER.filter((role) => role !== 'user');

const SEARCH_DELAY_MS = 300;
const MIN_QUERY = 2;

const personMeta = (user: any) =>
    user.role === 'user'
        ? user.email
        : `${user.email} · ${roleLabel(user.role)}`;

/**
 * Search field with the people under it; a click picks one. Until something
 * is typed it offers recently active people without a role.
 */
const PersonPicker = ({ profile, onPick }: any) => {
    const [query, setQuery] = useState('');
    const [found, setFound] = useState<{ needle: string; users: any[] } | null>(
        null,
    );
    const text = query.trim();
    const needle = text.length >= MIN_QUERY ? text : '';
    const loading = found?.needle !== needle;

    useEffect(() => {
        let cancelled = false;
        const timer = window.setTimeout(
            async () => {
                const result = await getAdminUsers({
                    search: needle,
                    roles: needle ? '' : 'user',
                    limit: 20,
                    sort: 'activity',
                }).catch(() => null);
                if (!cancelled) {
                    setFound({
                        needle,
                        users: result?.status ? result.data.items : [],
                    });
                }
            },
            needle ? SEARCH_DELAY_MS : 0,
        );
        return () => {
            cancelled = true;
            window.clearTimeout(timer);
        };
    }, [needle]);

    const people = (found?.users ?? []).filter(
        (user: any) => roleChoices(profile, user).length > 0,
    );

    return (
        <div className="admin_staff_picker">
            <InputField
                autoFocus
                type="search"
                icon={<SearchIcon />}
                placeholder="Nickname or email"
                aria-label="Search by nickname or email"
                length={100}
                value={query}
                onChange={(event: any) => setQuery(event.target.value)}
                onClear={() => setQuery('')}
                onKeyDown={(event: any) => {
                    if (event.key === 'Enter' && !loading && people.length) {
                        event.preventDefault();
                        onPick(people[0]);
                    }
                }}
            />
            <div className="admin_staff_picker_list" aria-busy={loading}>
                {loading ? (
                    <Loading size={24} />
                ) : people.length ? (
                    people.map((user: any) => (
                        <button
                            key={user._id}
                            type="button"
                            className="admin_staff_picker_person app-transition"
                            onClick={() => onPick(user)}
                        >
                            <UserBadge
                                data={user}
                                meta={personMeta(user)}
                                asLink={false}
                                hoverCard={false}
                            />
                        </button>
                    ))
                ) : (
                    <EmptyState
                        size="sm"
                        icon={SearchIcon}
                        title="No users found"
                        hint="Check the nickname or email and try again."
                    />
                )}
            </div>
        </div>
    );
};

/**
 * Two steps in one window: find a person, then choose their role. Opened with
 * `initialUser` it starts from the role; "Change" goes back to the search.
 */
const StaffRoleForm = ({
    profile,
    initialUser = null,
    onGranted,
    onRemoved,
    onClose,
}: any) => {
    const { showToast } = useContext(AppContext);
    const [person, setPerson] = useState<any>(initialUser);
    const [saving, setSaving] = useState(false);

    const grantable = useMemo(
        () =>
            STAFF_ROLES.filter((role) =>
                (profile?.role_management || []).includes(role),
            ),
        [profile],
    );
    const startRole = (user: any) =>
        grantable.includes(user?.role)
            ? user.role
            : (grantable[grantable.length - 1] ?? '');
    const [role, setRole] = useState<string>(() => startRole(initialUser));
    const hasRole = Boolean(person) && person.role !== 'user';

    const pickPerson = (user: any) => {
        setPerson(user);
        setRole(startRole(user));
    };

    const save = async (next: string) => {
        if (!person || !next || saving) {
            return;
        }
        setSaving(true);
        let result;
        try {
            result = await assignRole([person], next);
        } finally {
            setSaving(false);
        }
        showToast(roleResultToast(result, next));
        if (result.failed.length) {
            return;
        }
        if (next === 'user') {
            onRemoved(result.done);
        } else {
            onGranted(result.done);
        }
        onClose();
    };

    return (
        <div className="admin_staff_add">
            {person ? (
                <>
                    <div className="admin_staff_add_person">
                        <UserBadge
                            data={person}
                            meta={personMeta(person)}
                            asLink={false}
                            hoverCard={false}
                        />
                        <ActionButton
                            size="sm"
                            disabled={saving}
                            onClick={() => setPerson(null)}
                        >
                            Change
                        </ActionButton>
                    </div>
                    <div className="admin_staff_add_role">
                        <p className="admin_staff_add_label">Role</p>
                        <RoleRadioGroup
                            roles={grantable}
                            value={role}
                            onChange={setRole}
                            disabled={saving}
                            name="staff_role"
                        />
                    </div>
                </>
            ) : (
                <PersonPicker profile={profile} onPick={pickPerson} />
            )}
            <ModalFooter
                hint={
                    hasRole ? (
                        <DangerButton
                            onClick={() => void save('user')}
                            disabled={saving}
                        >
                            Remove role
                        </DangerButton>
                    ) : null
                }
            >
                <ActionButton onClick={onClose} disabled={saving}>
                    Cancel
                </ActionButton>
                <PrimaryButton
                    onClick={() => void save(role)}
                    isLoading={saving}
                    disabled={!person || !role || person.role === role}
                >
                    {hasRole ? 'Save' : 'Add'}
                </PrimaryButton>
            </ModalFooter>
        </div>
    );
};

const AdminsPage = () => {
    const { profile, showToast, showModalWindow, requestCloseModal } =
        useContext(AppContext);
    const [staff, setStaff] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(true);

    const loadStaff = useCallback(async () => {
        const result = await getAdminUsers({
            roles: 'staff',
            limit: STAFF_LIMIT,
            sort: 'activity',
        });
        if (result?.status) {
            setStaff(result.data.items);
        } else {
            showToast({
                type: 'error',
                message: result?.message || 'Could not load administrators',
            });
        }
        setIsLoading(false);
    }, [showToast]);

    useEffect(() => {
        loadStaff();
    }, [loadStaff]);

    const presence = usePresence(
        useMemo(() => staff.map((user: any) => String(user._id)), [staff]),
    );

    const groups = useMemo(
        () =>
            STAFF_ROLES.map((role) => ({
                role,
                people: staff.filter((user: any) => user.role === role),
            })).filter((group) => group.people.length),
        [staff],
    );

    const handleGranted = (users: any[]) =>
        setStaff((previous: any[]) => {
            const ids = new Set(users.map((user: any) => user._id));
            return [
                ...users,
                ...previous.filter((item: any) => !ids.has(item._id)),
            ];
        });

    const handleRemoved = (users: any[]) =>
        setStaff((previous: any[]) => {
            const ids = new Set(users.map((user: any) => user._id));
            return previous.filter((item: any) => !ids.has(item._id));
        });

    const canGrant = STAFF_ROLES.some((role) =>
        (profile?.role_management || []).includes(role),
    );

    const openAddModal = () =>
        showModalWindow({
            title: 'Add administrator',
            type: 'window',
            subtitle: 'Find a person by nickname or email and choose a role',
            icon: <AdminsIcon />,
            size: 'medium',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <StaffRoleForm
                    profile={profile}
                    onGranted={handleGranted}
                    onRemoved={handleRemoved}
                    onClose={requestCloseModal}
                />
            ),
        });

    const manageable = canManageRoles(profile);
    const canEdit = (user: any) =>
        manageable && roleChoices(profile, user).length > 0;

    const openEditModal = (user: any) =>
        showModalWindow({
            title: 'Edit role',
            type: 'window',
            subtitle: 'Choose what this person can do',
            icon: <AdminsIcon />,
            size: 'medium',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <StaffRoleForm
                    profile={profile}
                    initialUser={user}
                    onGranted={handleGranted}
                    onRemoved={handleRemoved}
                    onClose={requestCloseModal}
                />
            ),
        });

    const columns: DataTableColumn<any>[] = [
        {
            key: 'name',
            header: 'Person',
            sortable: true,
            width: 'minmax(0, 1.6fr)',
            sortValue: (user) => user.nick_name,
            skeleton: <UserSkeleton />,
            render: (user) => (
                <UserBadge
                    data={user}
                    online={Boolean(presence[user._id]?.online)}
                />
            ),
        },
        {
            key: 'email',
            header: 'Email',
            sortable: true,
            width: 'minmax(0, 1.4fr)',
            mobileWidth: null,
            sortValue: (user) => user.email,
            render: (user) => user.email || '—',
        },
        {
            key: 'activity',
            header: 'Last seen',
            sortable: true,
            defaultOrder: 'desc',
            width: 'minmax(0, 1fr)',
            mobileWidth: 'auto',
            className: 'admin_staff_cell_strong',
            sortValue: (user) =>
                presence[user._id]?.online
                    ? Number.MAX_SAFE_INTEGER
                    : new Date(
                          presence[user._id]?.at ?? user.last_activity_at ?? 0,
                      ).getTime(),
            render: (user) =>
                lastSeenLabel(
                    presence[user._id]?.at ?? user.last_activity_at,
                    Boolean(presence[user._id]?.online),
                ),
        },
    ];

    return (
        <div className="admin_staff">
            {canGrant ? (
                <PageToolbar>
                    <div className="admin_toolbar_actions">
                        <PrimaryButton size="sm" onClick={openAddModal}>
                            <PlusIcon className="admin_staff_add_icon" />
                            Add administrator
                        </PrimaryButton>
                    </div>
                </PageToolbar>
            ) : null}

            {isLoading ? (
                <div className="admin_staff_groups" aria-busy="true">
                    {[0, 1].map((index) => (
                        <section key={index} className="admin_staff_group">
                            <div className="admin_staff_group_head">
                                <Skeleton width={32} height={32} />
                                <div className="admin_staff_group_copy">
                                    <Skeleton width={160} height={20} />
                                    <Skeleton width={220} height={16} />
                                </div>
                            </div>
                            <DataTable
                                ariaLabel="Administrators"
                                columns={columns}
                                rows={[]}
                                rowKey={(user: any) => String(user._id)}
                                loading
                                skeletonRows={3}
                            />
                        </section>
                    ))}
                </div>
            ) : groups.length ? (
                <div className="admin_staff_groups">
                    {groups.map((group) => (
                        <section key={group.role} className="admin_staff_group">
                            <div className="admin_staff_group_head">
                                <span className="admin_staff_group_icon">
                                    {roleIcon(group.role)}
                                </span>
                                <div className="admin_staff_group_copy">
                                    <h3>
                                        {roleLabel(group.role)}
                                        <Pill>{group.people.length}</Pill>
                                    </h3>
                                    <p>{roleDescription(group.role)}</p>
                                </div>
                            </div>
                            <DataTable
                                ariaLabel={roleLabel(group.role)}
                                columns={columns}
                                rows={group.people}
                                rowKey={(user: any) => String(user._id)}
                                defaultSort={{ key: 'activity', order: 'desc' }}
                                onRowClick={openEditModal}
                                isRowClickable={canEdit}
                            />
                        </section>
                    ))}
                </div>
            ) : (
                <p className="admin_staff_empty">
                    Nobody has a special role yet
                </p>
            )}
        </div>
    );
};

export default AdminsPage;
