'use client';

import { useContext, useMemo, useState } from 'react';

import { AppContext } from '@/providers/AppProviders';

import ActionButton from '../../components/Ui/ActionButton';
import ModalFooter from '../../components/Ui/ModalFooter';
import PrimaryButton from '../../components/Ui/PrimaryButton';

import { ROLE_ORDER, roleChoices } from './adminRoles';
import { RoleRadioGroup, assignRole, roleResultToast } from './adminPeople';

/**
 * Role picker for one or several people. Only roles the current admin may
 * give are offered; people whose role they may not touch are reported back.
 */
const AssignRoleForm = ({ users, profile, onDone, onClose }: any) => {
    const { showToast } = useContext(AppContext);
    const single = users.length === 1 ? users[0] : null;
    const [role, setRole] = useState<string>(single?.role ?? '');
    const [saving, setSaving] = useState(false);

    const roles = useMemo(() => {
        const allowed = new Set<string>(profile?.role_management || []);
        return single
            ? roleChoices(profile, single)
            : ROLE_ORDER.filter((item) => allowed.has(item));
    }, [profile, single]);

    const save = async () => {
        if (!role || saving) {
            return;
        }
        const manageable = users.filter(
            (user: any) => roleChoices(profile, user).length > 0,
        );
        const skipped = users
            .filter((user: any) => !manageable.includes(user))
            .map((user: any) => ({
                user,
                message: 'you cannot change their role',
            }));

        setSaving(true);
        let result;
        try {
            result = await assignRole(manageable, role);
        } finally {
            setSaving(false);
        }
        const outcome = {
            done: result.done,
            failed: [...result.failed, ...skipped],
        };
        showToast(roleResultToast(outcome, role));
        onDone?.(outcome.done);
        if (outcome.done.length) {
            onClose();
        }
    };

    return (
        <div className="admin_assign_role">
            <RoleRadioGroup
                roles={roles}
                value={role}
                onChange={setRole}
                disabled={saving}
                name="assign_role"
            />
            <ModalFooter>
                <ActionButton onClick={onClose} disabled={saving}>
                    Cancel
                </ActionButton>
                <PrimaryButton
                    onClick={save}
                    isLoading={saving}
                    disabled={!role || (single && role === single.role)}
                >
                    Save
                </PrimaryButton>
            </ModalFooter>
        </div>
    );
};

export default AssignRoleForm;
