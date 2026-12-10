import type { ReactNode } from 'react';

type DetailProps = { label: string; children?: ReactNode };

/** "Label  value" line of an admin drawer; nothing when there is no value. */
const Detail = ({ label, children }: DetailProps) =>
    children === null || children === undefined || children === '' ? null : (
        <div className="admin_detail">
            <span className="admin_detail_label">{label}</span>
            <span className="admin_detail_value">{children}</span>
        </div>
    );

export default Detail;
