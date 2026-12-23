'use client';

import { createContext, useContext } from 'react';

import { splitMatches } from '../../../utils/highlight';

import './Highlight.scss';

const HighlightContext = createContext('');

/** What the search around looks for; every Highlight inside marks it. */
export const HighlightProvider = HighlightContext.Provider;

export const useHighlight = () => useContext(HighlightContext);

/** Text with the matches of the current search marked. */
const Highlight = ({ children }: { children?: unknown }) => {
    const query = useHighlight();

    if (children === null || children === undefined) {
        return null;
    }

    const text = String(children);

    if (!query) {
        return <>{text}</>;
    }

    return (
        <>
            {splitMatches(text, query).map((part, index) =>
                part.match ? (
                    <mark key={index} className="highlight">
                        {part.text}
                    </mark>
                ) : (
                    part.text
                ),
            )}
        </>
    );
};

export default Highlight;
