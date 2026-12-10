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
import { getAdminUsers, updateRole } from '../../api/users.api';

import ChevronDownIcon from '../../assets/svg/chevron-down.svg';
import PlusIcon from '../../assets/svg/plus-icon.svg';
import AdminsIcon from '../../assets/svg/protected-icon.svg';
import UserAvatar from '../../components/UserBadge/UserAvatar';
import Popup from '../../components/Ui/Popup';
import Loading from '../../components/Ui/Loading';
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
    PersonAvatar,
    PersonName,
    RoleRadioGroup,
    assignRole,
    lastSeenLine,
    roleResultToast,
    usePresence,
} from './adminPeople';
import { pluralize } from '../../utils/format';

import './Admins.scss';

const STAFF_LIMIT = 50;
const STAFF_ROLES = ROLE_ORDER.filter((role) => role !== 'user');

const AddAdminsForm = ({ profile, onGranted, onClose }: any) => {
    const { showToast } = useContext(AppContext);
    const [found, setFound] = useState<any[]>([]);
    const [query, setQuery] = useState('');
    const [searching, setSearching] = useState(false);
    const [picked, setPicked] = useState<string[]>([]);
    const [saving, setSaving] = useState(false);
    // Picked people stay known even when a later search no longer lists them.
    const known = useRef<Record<string, any>>({});
    const requestId = useRef(0);

    const grantable = useMemo(
        () =>
            STAFF_ROLES.filter((role) =>
                (profile?.role_management || []).includes(role),
            ),
        [profile],
    );
    const [role, setRole] = useState<string>(
        grantable[grantable.length - 1] ?? '',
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

    const options = found
        .filter((user: any) => roleChoices(profile, user).length > 0)
        .map((user: any) => ({
            value: String(user._id),
            label: user.nick_name,
            description:
                user.role === 'user'
                    ? user.email
                    : `${user.email} · ${roleLabel(user.role)}`,
            icon: <UserAvatar data={user} />,
        }));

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
                inline
                autoFocus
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
            <ModalFooter>
                <ActionButton onClick={onClose} disabled={saving}>
                    Cancel
                </ActionButton>
                <PrimaryButton
                    onClick={grant}
                    isLoading={saving}
                    disabled={!picked.length || !role}
                >
                    {picked.length > 1 ? `Add ${picked.length}` : 'Add'}
                </PrimaryButton>
            </ModalFooter>
        </div>
    );
};

const RoleSelect = ({ user, choices, onChange }: any) => {
    const grants = choices.filter((role: string) => role !== 'user');
    const sections: any[] = [
        grants.map((role: string) => ({
            title: roleLabel(role),
            icon: roleIcon(role),
            isActive: role === user.role,
            onClick: () => onChange(user, role),
        })),
    ];
    if (choices.includes('user')) {
        sections.push([
            {
                title: 'Remove role',
                type: 'danger',
                onClick: () => onChange(user, 'user'),
            },
        ]);
    }

    return (
        <Popup body={sections}>
            <button
                type="button"
                className="admin_select_trigger"
                aria-label={`Role of ${user.nick_name}`}
            >
                {roleLabel(user.role)}
                <ChevronDownIcon />
            </button>
        </Popup>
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

    const changeRole = async (user: any, role: string) => {
        if (role === user.role) {
            return;
        }
        const index = staff.findIndex((item: any) => item._id === user._id);
        setStaff((previous: any[]) =>
            role === 'user'
                ? previous.filter((item: any) => item._id !== user._id)
                : previous.map((item: any) =>
                      item._id === user._id ? { ...item, role } : item,
                  ),
        );
        const result = await updateRole(user._id, role);
        if (!result?.status) {
            setStaff((previous: any[]) => {
                if (previous.some((item: any) => item._id === user._id)) {
                    return previous.map((item: any) =>
                        item._id === user._id ? user : item,
                    );
                }
                const next = [...previous];
                next.splice(
                    index < 0 ? next.length : Math.min(index, next.length),
                    0,
                    user,
                );
                return next;
            });
            showToast({
                type: 'error',
                message: result?.message || 'Could not change the role',
            });
            return;
        }
        showToast({
            type: 'success',
            message:
                role === 'user'
                    ? `${user.nick_name} is a regular user again`
                    : `${user.nick_name} is now ${roleLabel(role).toLowerCase()}`,
        });
    };

    const handleGranted = (users: any[]) =>
        setStaff((previous: any[]) => {
            const ids = new Set(users.map((user: any) => user._id));
            return [
                ...users,
                ...previous.filter((item: any) => !ids.has(item._id)),
            ];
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

    return (
        <div className="admin_staff">
            <header className="admin_section_head">
                <div className="admin_section_head_copy">
                    <h2 className="admin_section_title">Administrators</h2>
                    <p className="admin_section_subtitle">
                        {isLoading
                            ? null
                            : `${staff.length} ${pluralize(staff.length, 'person', 'people')} with a role.`}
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
                <Loading size={40} />
            ) : groups.length ? (
                <div className="admin_staff_groups">
                    {groups.map((group) => (
                        <section key={group.role} className="admin_staff_group">
                            <div className="admin_staff_group_role">
                                <h3>{roleLabel(group.role)}</h3>
                                <p>{roleDescription(group.role)}</p>
                            </div>
                            <div className="admin_staff_group_people">
                                {group.people.map((user: any) => {
                                    const online = Boolean(
                                        presence[user._id]?.online,
                                    );
                                    const choices = roleChoices(profile, user);
                                    return (
                                        <div
                                            key={user._id}
                                            className="admin_staff_person"
                                        >
                                            <PersonAvatar
                                                user={user}
                                                online={online}
                                            />
                                            <div className="admin_staff_person_copy">
                                                <PersonName user={user} />
                                                <span className="admin_staff_person_seen">
                                                    {lastSeenLine(
                                                        presence[user._id]
                                                            ?.at ??
                                                            user.last_activity_at,
                                                        online,
                                                    )}
                                                </span>
                                            </div>
                                            <div className="admin_staff_person_role">
                                                {manageable &&
                                                choices.length ? (
                                                    <RoleSelect
                                                        user={user}
                                                        choices={choices}
                                                        onChange={changeRole}
                                                    />
                                                ) : (
                                                    <span className="admin_staff_person_role_static">
                                                        {roleLabel(user.role)}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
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
