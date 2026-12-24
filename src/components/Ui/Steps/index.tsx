import type { ReactNode } from 'react';

import './Steps.scss';

export type StepTone = 'default' | 'success' | 'warning' | 'error';

/** Things that happened one after another, on a line with points. */
export const Steps = ({ children }: { children: ReactNode }) => (
    <div className="steps">{children}</div>
);

export const Step = ({
    title,
    meta,
    tone = 'default',
    children,
}: {
    title: ReactNode;
    /** On the right of the title: when it happened, or a short note. */
    meta?: ReactNode;
    tone?: StepTone;
    children?: ReactNode;
}) => (
    <section className="step">
        <header className="step_header">
            <span className={`step_node step_node_${tone}`} />
            {typeof title === 'string' ? <h4>{title}</h4> : title}
            {meta ? <span className="step_meta">{meta}</span> : null}
        </header>
        {children ? <div className="step_body">{children}</div> : null}
    </section>
);
