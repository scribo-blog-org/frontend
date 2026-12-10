import './DefaultContainer.scss';

import PageTransition from '../PageTransition';
import { PageAsideFrame } from '../PageAside';

export default function DefaultContainer({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="default-container">
            <PageTransition>
                <PageAsideFrame>{children}</PageAsideFrame>
            </PageTransition>
        </div>
    );
}
