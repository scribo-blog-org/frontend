'use client';

import './SwitchBar.scss';

export default function SwitchBar({
    activeIndex,
    setActiveIndex,
    onChange,
    items,
    className = '',
}: any) {
    const selectIndex = onChange ?? setActiveIndex;

    return (
        <div className={`switcher_bar app-transition ${className}`}>
            {items?.map((item: any, index: any) => (
                <button
                    key={index}
                    type="button"
                    className={`switcher_bar_item app-transition ${
                        activeIndex === index ? 'switcher_bar_item_active' : ''
                    }`}
                    onClick={() => selectIndex?.(index)}
                >
                    {item}
                </button>
            ))}
        </div>
    );
}
