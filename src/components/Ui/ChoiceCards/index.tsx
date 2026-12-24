'use client';

import { useId } from 'react';

import './ChoiceCards.scss';

type ChoiceCardsProps = {
    /** Accessible name of the group. */
    label: string;
    options: { value: string; name: string; description?: string }[];
    value: string;
    onChange: (value: string) => void;
    disabled?: boolean;
};

/** One of a few options, each with a line that explains it. */
const ChoiceCards = ({
    label,
    options,
    value,
    onChange,
    disabled = false,
}: ChoiceCardsProps) => {
    const name = useId();

    return (
        <div className="choice_cards" role="radiogroup" aria-label={label}>
            {options.map((option) => (
                <label
                    key={option.value}
                    className={`choice_card${
                        option.value === value ? ' choice_card_active' : ''
                    }${disabled ? ' choice_card_disabled' : ''}`}
                >
                    <input
                        type="radio"
                        name={name}
                        className="choice_card_input"
                        value={option.value}
                        checked={option.value === value}
                        disabled={disabled}
                        onChange={() => onChange(option.value)}
                    />
                    <span className="choice_card_name">{option.name}</span>
                    {option.description ? (
                        <span className="choice_card_description">
                            {option.description}
                        </span>
                    ) : null}
                </label>
            ))}
        </div>
    );
};

export default ChoiceCards;
