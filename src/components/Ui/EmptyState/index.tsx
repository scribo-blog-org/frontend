'use client';

import type { ComponentType, ReactNode, SVGProps } from 'react';

import './EmptyState.scss';

type EmptyStateProps = {
    icon?: ComponentType<SVGProps<SVGSVGElement>>;
    title: ReactNode;
    hint?: ReactNode;
    action?: ReactNode;
    size?: 'sm' | 'md';
    /**
     * Page-level empty state: takes the free area of the page and sits
     * centered, about a quarter of the way down.
     */
    fill?: boolean;
    className?: string;
};

const EmptyState = ({
    icon: Icon,
    title,
    hint,
    action,
    size = 'md',
    fill = false,
    className = '',
}: EmptyStateProps) => (
    <div
        className={`empty_state empty_state_${size}${fill ? ' empty_state_fill' : ''} ${className}`.trim()}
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
