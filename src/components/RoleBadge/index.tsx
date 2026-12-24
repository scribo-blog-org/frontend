'use client';

import AdminIcon from '../../assets/svg/protected-icon.svg';
import AuthorIcon from '../../assets/svg/author.svg';
import ModeratorIcon from '../../assets/svg/shield-security.svg';
import TechAdminIcon from '../../assets/svg/tech-admin.svg';

import { Pill } from '../Ui';

const BADGES: Record<string, { label: string; Icon: any }> = {
    author: { label: 'Author', Icon: AuthorIcon },
    moderator: { label: 'Moderator', Icon: ModeratorIcon },
    admin: { label: 'Administrator', Icon: AdminIcon },
    tech_admin: { label: 'Technical administrator', Icon: TechAdminIcon },
};

/** Role of a person as a neutral `Pill`; plain users have none. */
const RoleBadge = ({ user }: { user: any }) => {
    const badge = BADGES[user?.role];

    if (!badge) {
        return null;
    }

    const { Icon, label } = badge;

    return <Pill icon={<Icon />}>{label}</Pill>;
};

export default RoleBadge;
