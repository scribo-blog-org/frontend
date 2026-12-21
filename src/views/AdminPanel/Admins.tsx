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
import { getAdminUsers } from '../../api/users.api';

import EditIcon from '../../assets/svg/edit.svg';
import PlusIcon from '../../assets/svg/plus-icon.svg';
import AdminsIcon from '../../assets/svg/protected-icon.svg';
import UserBadge from '../../components/UserBadge';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import DangerButton from '../../components/Ui/DangerButton';
import DataTable from '../../components/Ui/DataTable';
import type { DataTableColumn } from '../../components/Ui/DataTable';
import { Pill } from '../../components/Ui/Panel';
import { Skeleton, UserSkeleton } from '../../components/Ui/Skeleton';
import PrimaryButton from '../../components/Ui/PrimaryButton';
import ActionButton from '../../components/Ui/ActionButton';
import ModalFooter from '../../components/Ui/ModalFooter';
import MultiSelect from '../../components/Ui/MultiSelect';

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
import { pluralize } from '../../utils/format';

import './Admins.scss';

const STAFF_LIMIT = 50;
const STAFF_ROLES = ROLE_ORDER.filter((role) => role !== 'user');

const userOption = (user: any) => ({
    value: String(user._id),
    label: user.nick_name,
    description:
        user.role === 'user'
            ? user.email
            : `${user.email} · ${roleLabel(user.role)}`,
    icon: <UserAvatar data={user} />,
});

/**
 * Pick people and a staff role. Opened empty from "Add administrator", or
 * with a person and their current role already filled in to edit it.
 */
const AddAdminsForm = ({
    profile,
    initialUsers = [],
    onGranted,
    onRemoved,
    onClose,
}: any) => {
    const { showToast } = useContext(AppContext);
    const editing = initialUsers.length > 0;
    const [found, setFound] = useState<any[]>([]);
    const [query, setQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [picked, setPicked] = useState<string[]>(() =>
        initialUsers.map((user: any) => String(user._id)),
    );
    const [saving, setSaving] = useState(false);
    // Picked people stay known even when a later search no longer lists them.
    const known = useRef<Record<string, any>>(
        Object.fromEntries(
            initialUsers.map((user: any) => [String(user._id), user]),
        ),
    );
    const requestId = useRef(0);

    const grantable = useMemo(
        () =>
            STAFF_ROLES.filter((role) =>
                (profile?.role_management || []).includes(role),
            ),
        [profile],
    );
    const [role, setRole] = useState<string>(() => {
        const current = initialUsers[0]?.role;
        return editing && grantable.includes(current)
            ? current
            : (grantable[grantable.length - 1] ?? '');
    });
    const unchanged =
        editing &&
        picked.length === initialUsers.length &&
        initialUsers.every(
            (user: any) =>
                picked.includes(String(user._id)) && user.role === role,
        );

    const search = useCallback(async (text: string) => {
        const value = text.trim();
        setQuery(value);
        const current = ++requestId.current;
        if (value.length < 2) {
            setFound([]);
            setSearching(false);
            return;
        }
        setSearching(true);
        const result = await getAdminUsers({
            search: value,
            limit: 8,
            sort: 'activity',
        });
        if (current !== requestId.current) {
            return;
        }
        const items = result?.status ? result.data.items : [];
        items.forEach((user: any) => {
            known.current[user._id] = user;
        });
        setFound(items);
        setSearching(false);
    }, []);

    // Before the first search, the people being edited are the options, so
    // their chips have names and avatars.
    const options = (query.length < 2 ? initialUsers : found)
        .filter((user: any) => roleChoices(profile, user).length > 0)
        .map(userOption);

    const removeRole = async () => {
        const users = picked.map((id) => known.current[id]).filter(Boolean);
        if (!users.length || saving) {
            return;
        }
        setSaving(true);
        let result;
        try {
            result = await assignRole(users, 'user');
        } finally {
            setSaving(false);
        }
        showToast(roleResultToast(result, 'user'));
        if (result.done.length) {
            onRemoved?.(result.done);
        }
        if (!result.failed.length) {
            onClose();
        }
    };

    const grant = async () => {
        if (!picked.length || !role || saving) {
            return;
        }
        const users = picked.map((id) => known.current[id]).filter(Boolean);
        setSaving(true);
        let result;
        try {
            result = await assignRole(users, role);
        } finally {
            setSaving(false);
        }
        showToast(roleResultToast(result, role));
        if (result.done.length) {
            onGranted(result.done);
        }
        if (!result.failed.length) {
            onClose();
        } else {
            const failedIds = new Set(
                result.failed.map((item: any) => String(item.user._id)),
            );
            setPicked((current) => current.filter((id) => failedIds.has(id)));
        }
    };

    return (
        <div className="admin_staff_add">
            <MultiSelect
                autoFocus={!editing}
                external
                options={options}
                value={picked}
                onChange={(next) => setPicked(next)}
                onSearch={search}
                loading={searching}
                disabled={saving}
                placeholder="Nickname or email"
                emptyLabel={
                    query.length < 2
                        ? 'Type at least two letters of a nickname or email'
                        : 'No users found'
                }
            />
            <div className="admin_staff_add_role">
                <p className="admin_staff_add_label">Role</p>
                <RoleRadioGroup
                    roles={grantable}
                    value={role}
                    onChange={setRole}
                    disabled={saving}
                    name="add_admin_role"
                />
            </div>
            <ModalFooter
                hint={
                    editing ? (
                        <DangerButton
                            onClick={() => void removeRole()}
                            disabled={saving || !picked.length}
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
                    onClick={grant}
                    isLoading={saving}
                    disabled={!picked.length || !role || unchanged}
                >
                    {editing
                        ? 'Save'
                        : picked.length > 1
                          ? `Add ${picked.length}`
                          : 'Add'}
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
            title: 'Add administrators',
            subtitle: 'Find people by nickname or email and choose a role',
            icon: <AdminsIcon />,
            size: 'medium',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <AddAdminsForm
                    profile={profile}
                    onGranted={handleGranted}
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
            subtitle: user.nick_name,
            icon: <AdminsIcon />,
            size: 'medium',
            showCloseButton: true,
            closeFunc: () => {},
            content: (
                <AddAdminsForm
                    profile={profile}
                    initialUsers={[user]}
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
            // The row opens the role editor, so the name does not look like
            // a link; the profile is one click away in the hover card.
            render: (user) => (
                <UserBadge
                    data={user}
                    asLink={false}
                    interactive={false}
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
        {
            key: 'edit',
            ariaLabel: 'Edit role',
            width: '28px',
            align: 'end',
            render: (user) =>
                canEdit(user) ? (
                    <span className="admin_staff_edit" aria-hidden="true">
                        <EditIcon />
                    </span>
                ) : null,
        },
    ];

    return (
        <div className="admin_staff">
            <header className="admin_section_head">
                <div className="admin_section_head_copy">
                    <p className="admin_section_subtitle">
                        {isLoading ? (
                            <Skeleton
                                className="admin_section_subtitle_skeleton"
                                width={260}
                                height={12}
                            />
                        ) : (
                            `${staff.length} ${pluralize(staff.length, 'person', 'people')} with a role.`
                        )}
                    </p>
                </div>
                {canGrant ? (
                    <PrimaryButton size="sm" onClick={openAddModal}>
                        <PlusIcon className="admin_staff_add_icon" />
                        Add administrator
                    </PrimaryButton>
                ) : null}
            </header>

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
                                onRowClick={
                                    manageable
                                        ? (user: any) =>
                                              canEdit(user) &&
                                              openEditModal(user)
                                        : undefined
                                }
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
