'use client';

import type { ComponentType, ReactNode, SVGProps } from 'react';

import './EmptyState.scss';

type EmptyStateProps = {
    icon?: ComponentType<SVGProps<SVGSVGElement>>;
    title: ReactNode;
    hint?: ReactNode;
    action?: ReactNode;
    size?: 'sm' | 'md';
    className?: string;
};

const EmptyState = ({
    icon: Icon,
    title,
    hint,
    action,
    size = 'md',
    className = '',
}: EmptyStateProps) => (
    <div
        className={`empty_state empty_state_${size} ${className}`.trim()}
        role="status"
    >
        {Icon ? (
            <span className="empty_state_icon" aria-hidden="true">
                <Icon />
            </span>
        ) : null}
        <p className="empty_state_title">{title}</p>
        {hint ? <p className="empty_state_hint">{hint}</p> : null}
        {action ? <div className="empty_state_action">{action}</div> : null}
    </div>
);

export default EmptyState;
