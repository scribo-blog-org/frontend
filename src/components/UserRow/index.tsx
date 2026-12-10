'use client';

import { PanelRow } from '../Ui';
import UserBadge from '../UserBadge';
import UserActivityStatus from '../UserActivityStatus';

type UserRowProps = {
    user: any;
    viewerId?: string;
    status?: boolean;
    description?: any;
    trailing?: any;
    asLink?: boolean;
    onClick?: () => void;
    className?: string;
};

const UserRow = ({
    user,
    viewerId,
    status = true,
    description,
    trailing,
    asLink = true,
    onClick,
    className = '',
}: UserRowProps) => (
    <PanelRow
        className={`user_row ${className}`.trim()}
        title={
            <UserBadge
                data={user}
                size={36}
                asLink={asLink && !onClick}
                meta={
                    description ??
                    (status ? (
                        <UserActivityStatus user={user} viewerId={viewerId} />
                    ) : null)
                }
            />
        }
        trailing={trailing}
        onClick={onClick}
    />
);

export default UserRow;
