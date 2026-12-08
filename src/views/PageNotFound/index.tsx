'use client';

import { useEffect, useState } from 'react';
import { useNavigate, useLocation } from '@/navigation';

import PrimaryButton from '../../components/Ui/PrimaryButton';
import './PageNotFound.scss';

const PageNotFound = () => {
    const navigate = useNavigate();
    const location = useLocation();
    // The site's own origin, known only in the browser; the server render
    // shows the bare path so hydration matches.
    const [origin, setOrigin] = useState('');

    useEffect(() => {
        setOrigin(window.location.origin);
    }, []);

    return (
        <div className="page_not_found">
            <div className="page_not_found_sheet" aria-hidden="true">
                <div className="page_not_found_rules">
                    <span className="page_not_found_rule app-transition" />
                    <span className="page_not_found_rule app-transition" />
                    <span className="page_not_found_rule app-transition" />
                    <span className="page_not_found_rule app-transition" />
                    <span className="page_not_found_rule app-transition" />
                    <span className="page_not_found_rule app-transition" />
                    <span className="page_not_found_rule app-transition" />
                </div>
                <p className="page_not_found_code">
                    4<span className="page_not_found_zero" />4
                </p>
                <p className="page_not_found_draft">
                    {`${origin}${location.pathname}`}
                    <span className="page_not_found_caret" />
                </p>
            </div>
            <div className="page_not_found_copy">
                <h1>Page not found</h1>
                <p className="page_not_found_lead">
                    Nothing here yet. The draft may have stayed in the
                    author&apos;s head.
                </p>
                <PrimaryButton type="button" onClick={() => navigate('/')}>
                    Home
                </PrimaryButton>
            </div>
        </div>
    );
};

export default PageNotFound;
