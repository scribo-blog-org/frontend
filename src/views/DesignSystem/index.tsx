'use client';

import { Fragment, useContext, useEffect, useState } from 'react';
import type { ReactNode } from 'react';

import { useMediaQuery } from '../../hooks/useMediaQuery';

import { AppContext } from '@/providers/AppProviders';
import { PageAside } from '../../layouts/PageAside';

import Mention from '../../components/Mention';
import PageHeader from '../../components/PageHeader';
import ThemePicker from '../../components/ThemePicker';
import {
    ActionButton,
    Banner,
    Checkbox,
    ChipButton,
    ChoiceCards,
    ConfirmDialog,
    CopyButton,
    CopyValue,
    CountBadge,
    DangerButton,
    DataTable,
    Drawer,
    DropDown,
    DropFile,
    EmptyState,
    Field,
    Flyout,
    IconButton,
    InputField,
    Loading,
    MetaGrid,
    MultiSelect,
    OtpInput,
    Pagination,
    Panel,
    PanelRow,
    Pill,
    Popup,
    PrimaryButton,
    SearchSelect,
    StickyBar,
    Tabs,
    Toggle,
    Tooltip,
} from '../../components/Ui';
import type { DataTableColumn } from '../../components/Ui';
import DateTimeField from '../../components/Ui/DateTimeField';
import { Skeleton, SkeletonLines } from '../../components/Ui/Skeleton';
import UserAvatar from '../../components/UserBadge/UserAvatar';

import CalendarIcon from '../../assets/svg/calendar-icon.svg';
import CrossIcon from '../../assets/svg/cross-icon.svg';
import DeleteIcon from '../../assets/svg/delete.svg';
import EditIcon from '../../assets/svg/edit.svg';
import InfoIcon from '../../assets/svg/info.svg';
import NotificationIcon from '../../assets/svg/notification.svg';
import PlusIcon from '../../assets/svg/plus-icon.svg';
import PostIcon from '../../assets/svg/post.svg';
import SearchIcon from '../../assets/svg/search.svg';
import SecurityIcon from '../../assets/svg/security.svg';
import SettingsIcon from '../../assets/svg/settings.svg';
import ShareIcon from '../../assets/svg/share.svg';
import TagIcon from '../../assets/svg/tag.svg';
import ThreeDotsIcon from '../../assets/svg/three-dots.svg';
import TickCircleIcon from '../../assets/svg/tick-circle.svg';
import WarningIcon from '../../assets/svg/warning-icon.svg';

import './DesignSystem.scss';

const SECTIONS = [
    { id: 'color', title: 'Color' },
    { id: 'type', title: 'Typography' },
    { id: 'space', title: 'Spacing' },
    { id: 'motion', title: 'Motion' },
    { id: 'surface', title: 'Surfaces' },
    { id: 'buttons', title: 'Buttons' },
    { id: 'forms', title: 'Forms' },
    { id: 'navigation', title: 'Navigation' },
    { id: 'overlays', title: 'Overlays' },
    { id: 'feedback', title: 'Feedback' },
    { id: 'data', title: 'Data' },
];

const QuietButton = (props: any) => <ActionButton variant="quiet" {...props} />;

const FilledDangerButton = (props: any) => <DangerButton isActive {...props} />;

const BUTTON_KINDS = [
    ['Primary', PrimaryButton],
    ['Secondary', ActionButton],
    ['Quiet', QuietButton],
    ['Danger', DangerButton],
    ['Danger, filled', FilledDangerButton],
] as const;

const VISIBILITY = ['Everyone', 'Followers', 'Only me'];

const NESTED_OPTIONS = [
    {
        name: 'Writing',
        options: [
            { value: 'draft', name: 'Draft' },
            { value: 'review', name: 'In review' },
        ],
    },
    {
        name: 'Published',
        options: [
            { value: 'public', name: 'Public' },
            { value: 'unlisted', name: 'Unlisted' },
        ],
    },
];

const CHOICE_OPTIONS = [
    {
        value: 'question',
        name: 'Question',
        description: 'How something works',
    },
    { value: 'help', name: 'Help', description: 'Something is broken' },
    { value: 'idea', name: 'Idea', description: 'Something is missing' },
];

const SELECT_OPTIONS = [
    { value: 'design', label: 'Design' },
    { value: 'frontend', label: 'Frontend' },
    { value: 'backend', label: 'Backend' },
    { value: 'release', label: 'Release notes' },
    { value: 'support', label: 'Support' },
];

const TABLE_ROWS = [
    {
        id: '1',
        title: 'Update v9.0.0',
        author: 'Dev',
        views: 55,
        status: 'Published',
        tone: 'success',
    },
    {
        id: '2',
        title: 'Design system',
        author: 'maks',
        views: 12,
        status: 'In review',
        tone: 'warning',
    },
    {
        id: '3',
        title: 'Release notes',
        author: 'Dev',
        views: 128,
        status: 'Draft',
        tone: 'neutral',
    },
];

const TABLE_COLUMNS: DataTableColumn<(typeof TABLE_ROWS)[number]>[] = [
    {
        key: 'title',
        header: 'Post',
        width: 'minmax(0, 2fr)',
        sortable: true,
        sortValue: (row) => row.title,
        render: (row) => row.title,
    },
    {
        key: 'author',
        header: 'Author',
        width: 'minmax(0, 1fr)',
        mobileWidth: null,
        render: (row) => row.author,
    },
    {
        key: 'views',
        header: 'Views',
        width: '80px',
        align: 'end',
        sortable: true,
        defaultOrder: 'desc',
        sortValue: (row) => row.views,
        render: (row) => row.views,
    },
    {
        key: 'status',
        header: 'Status',
        width: '110px',
        render: (row) => <Pill tone={row.tone}>{row.status}</Pill>,
    },
];

const PAGE_ITEMS = Array.from(
    { length: 14 },
    (_, index) => `Item ${index + 1}`,
);

// The breakpoint where PageAside shows its column (PageAside.scss).
const ASIDE_QUERY = '(min-width: 1280px)';

const COLOR_GROUPS = [
    {
        title: 'Background',
        tokens: [
            ['--bg-shell', 'Behind the main panel'],
            ['--bg', 'Main panel, pages'],
            ['--bg-elevated', 'Fields, secondary buttons, menus, modals'],
            ['--bg-subtle', 'Cards, icon tiles, tooltips'],
        ],
    },
    {
        title: 'States',
        tokens: [
            ['--bg-hover', 'Hover, laid over any fill'],
            ['--bg-active', 'Pressed, selected'],
        ],
    },
    {
        title: 'Text and lines',
        tokens: [
            ['--fg', 'Text, icons'],
            ['--fg-muted', 'Secondary text'],
            ['--fg-subtle', 'Placeholders, footnotes'],
            ['--chart-bar', 'Bars of charts'],
            ['--border', 'Dividers'],
            ['--border-strong', 'Field outlines, menus'],
        ],
    },
    {
        title: 'Inverse and accent',
        tokens: [
            ['--inverse-bg', 'Primary buttons, active chips'],
            ['--inverse-fg', 'Text on inverse'],
            ['--accent-blue', 'Links, hashtags, mentions'],
            ['--selection-bg', 'Behind selected text'],
            ['--selection-fg', 'Selected text'],
        ],
    },
    {
        title: 'Status',
        tokens: [
            ['--success', 'Confirmations'],
            ['--warning', 'Warnings'],
            ['--danger', 'Errors, destructive actions'],
            ['--danger-fill', 'Filled destructive button'],
            ['--overlay', 'Modal backdrop'],
        ],
    },
];

const GRAYS = Array.from({ length: 18 }, (_, index) => `--gray-${index + 1}`);

const TYPE_SCALE = [
    ['--text-heading', '24', 'Big numbers, auth screens'],
    ['--text-title', '20', 'Section and dialog titles'],
    ['--text-body', '16', 'Posts, comments, messages'],
    ['--text-ui', '14', 'Menus, buttons, fields, tables'],
    ['--text-meta', '12', 'Time, counters, hints, pills'],
];

const SPACES = [
    ['--space-1', 4],
    ['--space-2', 8],
    ['--space-3', 12],
    ['--space-4', 16],
    ['--space-5', 24],
    ['--space-6', 32],
    ['--space-7', 48],
];

const RADII = [
    ['--radius-xs', '6', 'Tags, badges, small tiles'],
    ['--radius-sm', '8', 'Buttons, fields, menu items'],
    ['--radius', '12', 'Cards, menus, segmented tracks'],
    ['--radius-lg', '16', 'Main panel, modals, drawers'],
    ['--radius-pill', '999', 'Pills, avatars, round buttons'],
];

// One scale for buttons and fields together.
const HEIGHTS = [
    ['--control-sm', '32', 'Rows, tables, toolbars'],
    ['--control-md', '36', 'Default button and field'],
    ['--row-height', '44', 'Table and log rows'],
];

const MOTION = [
    ['--dur', '300 ms', 'Everything: controls, menus, windows, pages'],
];

const EASINGS = [
    ['--ease', 'Default (ease): hover, focus, toggles, fades, pages'],
    ['--ease-out', 'Menus and toasts popping in'],
    ['--ease-panel', 'Modals, drawers, sliding heights'],
    ['--ease-spring', 'Online dot and reactions only'],
];

const PAGE_WIDTHS = [
    ['--page-width', '872', 'Every page, one width'],
    ['--page-aside-width', '288', 'Right column, 1280+'],
];

const DROPDOWN_OPTIONS = [
    { value: 'request', name: 'Question' },
    { value: 'complaint', name: 'Complaint' },
    { value: 'help', name: 'Help' },
];

/** Reads the computed value of each token; re-read after a theme switch. */
const useTokenValues = (tokens: string[], themeKey: unknown) => {
    const [values, setValues] = useState<Record<string, string>>({});

    useEffect(() => {
        // The provider toggles `dark-theme` on body in its own effect, which
        // runs after this one: read on the next frame.
        const frame = requestAnimationFrame(() => {
            const style = getComputedStyle(document.body);
            setValues(
                Object.fromEntries(
                    tokens.map((token) => [
                        token,
                        style.getPropertyValue(token).trim(),
                    ]),
                ),
            );
        });

        return () => cancelAnimationFrame(frame);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [themeKey]);

    return values;
};

const Section = ({
    id,
    title,
    description,
    children,
}: {
    id: string;
    title: string;
    description?: ReactNode;
    children: ReactNode;
}) => (
    <section className="ds_section" id={id} aria-labelledby={`${id}-title`}>
        <header className="ds_section_head">
            <h2 id={`${id}-title`}>{title}</h2>
            {description ? <p>{description}</p> : null}
        </header>
        {children}
    </section>
);

const Demo = ({
    title,
    note,
    children,
    stack = false,
}: {
    title: string;
    note?: ReactNode;
    children: ReactNode;
    stack?: boolean;
}) => (
    <div className="ds_demo">
        <div className="ds_demo_head">
            <h3>{title}</h3>
            {note ? <code>{note}</code> : null}
        </div>
        <div className={`ds_demo_body${stack ? ' ds_demo_body_stack' : ''}`}>
            {children}
        </div>
    </div>
);

const DesignSystem = () => {
    const {
        themeMode,
        setThemeMode,
        isDarkTheme,
        showToast,
        showModalWindow,
        requestCloseModal,
    } = useContext(AppContext);

    const allTokens = [
        ...COLOR_GROUPS.flatMap((group) => group.tokens.map(([t]) => t)),
        ...GRAYS,
    ];
    const values = useTokenValues(allTokens, isDarkTheme);
    const hasAside = useMediaQuery(ASIDE_QUERY);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('secret-pass');
    const [choice, setChoice] = useState('question');
    const [file, setFile] = useState<File | null>(null);
    const [search, setSearch] = useState('design');
    const [kind, setKind] = useState('request');
    const [toggle, setToggle] = useState(true);
    const [checked, setChecked] = useState(true);
    const [otp, setOtp] = useState(['4', '2', '', '', '', '']);
    const [tab, setTab] = useState('posts');
    const [pillTab, setPillTab] = useState('all');
    const [segment, setSegment] = useState(0);
    const [chips, setChips] = useState<string[]>(['design']);
    const [confirmOpen, setConfirmOpen] = useState(false);
    const [stage, setStage] = useState('review');
    const [visibility, setVisibility] = useState(VISIBILITY[0]);

    const popupBody = [
        [
            { title: 'Edit', icon: <EditIcon />, onClick: () => {} },
            {
                title: 'Share to',
                icon: <ShareIcon />,
                type: 'submenu',
                items: [
                    [
                        { title: 'Copy link', onClick: () => {} },
                        { title: 'Send in a message', onClick: () => {} },
                    ],
                    [
                        {
                            title: 'More',
                            type: 'submenu',
                            items: [
                                [
                                    { title: 'Telegram', onClick: () => {} },
                                    { title: 'X', onClick: () => {} },
                                ],
                            ],
                        },
                    ],
                ],
            },
            {
                title: 'Visibility',
                icon: <SecurityIcon />,
                type: 'dropdown',
                items: [
                    VISIBILITY.map((option) => ({
                        title: option,
                        isActive: option === visibility,
                        onClick: () => setVisibility(option),
                    })),
                ],
            },
        ],
        [
            {
                title: 'Delete',
                icon: <DeleteIcon />,
                type: 'danger',
                onClick: () => setConfirmOpen(true),
            },
        ],
    ];
    const [drawerOpen, setDrawerOpen] = useState(false);
    const [topic, setTopic] = useState('');
    const [topics, setTopics] = useState<string[]>([]);
    const [tags, setTags] = useState<string[]>(['design']);
    const [dateTime, setDateTime] = useState('');

    const emailError =
        email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
            ? 'Enter a valid email'
            : null;

    const toggleChip = (chip: string) =>
        setChips((current) =>
            current.includes(chip)
                ? current.filter((item) => item !== chip)
                : [...current, chip],
        );

    const openModal = (type: 'dialog' | 'window') =>
        showModalWindow({
            type,
            title: 'Rename draft',
            subtitle: 'The global modal, opened with showModalWindow',
            size: 'small',
            content: (
                <Field title="Title">
                    <InputField defaultValue="Design system" />
                </Field>
            ),
            footer: (
                <div className="modal_window_body_footer_actions">
                    <ActionButton onClick={() => requestCloseModal()}>
                        Cancel
                    </ActionButton>
                    <PrimaryButton onClick={() => requestCloseModal()}>
                        Save
                    </PrimaryButton>
                </div>
            ),
        });

    const scrollTo = (id: string) =>
        document
            .getElementById(id)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });

    // Same control as Settings → Preferences. Only one copy is mounted: the
    // pickers share a radio group name.
    const themePanel = (
        <Panel
            title="Theme"
            hint="Switches the whole app"
            className="ds_theme_panel"
        >
            <ThemePicker value={themeMode} onChange={setThemeMode} />
        </Panel>
    );

    return (
        <div className="design_system">
            <StickyBar>
                <nav className="ds_index" aria-label="Sections">
                    {SECTIONS.map((section) => (
                        <ChipButton
                            key={section.id}
                            onClick={() => scrollTo(section.id)}
                        >
                            {section.title}
                        </ChipButton>
                    ))}
                </nav>
            </StickyBar>

            <PageHeader
                title="Design system"
                description="Tokens and components of Scribo, rendered with the real code. The same rules are written down in DESIGN_SYSTEM.md in the frontend repository."
                className="ds_header"
            />

            {hasAside ? (
                <PageAside>{themePanel}</PageAside>
            ) : (
                <div className="ds_theme_inline">{themePanel}</div>
            )}

            <Section
                id="color"
                title="Color"
                description="Semantic tokens from theme.scss. Values are read live, so they follow the theme switch."
            >
                {COLOR_GROUPS.map((group) => (
                    <Demo key={group.title} title={group.title} stack>
                        <div className="ds_swatches">
                            {group.tokens.map(([token, use]) => (
                                <div className="ds_swatch" key={token}>
                                    <span
                                        className="ds_swatch_chip"
                                        style={{ background: `var(${token})` }}
                                    />
                                    <span className="ds_swatch_text">
                                        <code>{token}</code>
                                        <span className="ds_swatch_value">
                                            {values[token] || '—'}
                                        </span>
                                        <span className="ds_swatch_use">
                                            {use}
                                        </span>
                                    </span>
                                </div>
                            ))}
                        </div>
                    </Demo>
                ))}
                <Demo title="Gray scale" note="--gray-1 … --gray-18" stack>
                    <div className="ds_grays">
                        {GRAYS.map((token, index) => (
                            <Tooltip
                                key={token}
                                text={`${token} ${values[token] ?? ''}`}
                            >
                                <span
                                    className={`ds_gray${index >= 8 ? ' ds_gray_light' : ''}`}
                                    style={{ background: `var(${token})` }}
                                >
                                    <span>{index + 1}</span>
                                </span>
                            </Tooltip>
                        ))}
                    </div>
                    <small>
                        Only used to define semantic tokens. Components never
                        reference a gray step directly.
                    </small>
                </Demo>
            </Section>

            <Section
                id="type"
                title="Typography"
                description="Geist 400 / 500 / 600 through --font-sans. Five sizes, one per role."
            >
                <Demo title="Elements" stack>
                    <div className="ds_type_samples">
                        <div className="ds_type_row">
                            <code>h1</code>
                            <h1>Write in the open</h1>
                        </div>
                        <div className="ds_type_row">
                            <code>h2</code>
                            <h2>Recent posts</h2>
                        </div>
                        <div className="ds_type_row">
                            <code>h3</code>
                            <h3>Notifications</h3>
                        </div>
                        <div className="ds_type_row">
                            <code>p</code>
                            <p>
                                Body text sits at 14px with a 1.5 line height.
                                Links use the{' '}
                                <a className="link" href="#type">
                                    accent blue
                                </a>
                                , hashtags look like{' '}
                                <span className="hashtag">#scribo</span> and
                                mentions like <Mention nick="maks" />.
                            </p>
                        </div>
                        <div className="ds_type_row">
                            <code>small</code>
                            <small>Edited 3 minutes ago</small>
                        </div>
                        <div className="ds_type_row">
                            <code>mono</code>
                            <code className="ds_mono">
                                GET /api/posts?limit=20
                            </code>
                        </div>
                    </div>
                </Demo>
                <Demo title="Scale" stack>
                    <div className="ds_scale">
                        {TYPE_SCALE.map(([token, size, use]) => (
                            <div className="ds_scale_row" key={token}>
                                <span
                                    className="ds_scale_sample"
                                    style={{ fontSize: `var(${token})` }}
                                >
                                    Scribo
                                </span>
                                <code>{token}</code>
                                <span className="ds_scale_meta">
                                    {size}px · {use}
                                </span>
                            </div>
                        ))}
                    </div>
                </Demo>
                <Demo title="Weights" note="400 · 500 · 600">
                    <span className="ds_weight" style={{ fontWeight: 400 }}>
                        Regular 400
                    </span>
                    <span className="ds_weight" style={{ fontWeight: 500 }}>
                        Medium 500
                    </span>
                    <span className="ds_weight" style={{ fontWeight: 600 }}>
                        Semibold 600
                    </span>
                </Demo>
            </Section>

            <Section
                id="space"
                title="Spacing and size"
                description="A 4px grid, five radii and two control heights, so buttons and fields line up. Inside a group 8–12, between groups 24, between sections 48."
            >
                <Demo title="Spacing" stack>
                    <div className="ds_spaces">
                        {SPACES.map(([token, size]) => (
                            <div className="ds_space" key={token}>
                                <span
                                    className="ds_space_bar"
                                    style={{ width: `var(${token})` }}
                                />
                                <code>{token}</code>
                                <span className="ds_scale_meta">{size}px</span>
                            </div>
                        ))}
                    </div>
                </Demo>
                <Demo title="Radius">
                    {RADII.map(([token, size, label]) => (
                        <div className="ds_radius" key={token}>
                            <span
                                className="ds_radius_box"
                                style={{ borderRadius: `var(${token})` }}
                            />
                            <code>{token}</code>
                            <span className="ds_scale_meta">
                                {size}px · {label}
                            </span>
                        </div>
                    ))}
                </Demo>
                <Demo title="Control and row height">
                    {HEIGHTS.map(([token, size, label]) => (
                        <div className="ds_height" key={token}>
                            <span
                                className="ds_height_bar"
                                style={{ height: `var(${token})` }}
                            >
                                {size}
                            </span>
                            <span className="ds_scale_meta">{label}</span>
                        </div>
                    ))}
                </Demo>
                <Demo title="Page width" note="@include page-column" stack>
                    <div className="ds_widths">
                        {PAGE_WIDTHS.map(([token, size, label]) => (
                            <div className="ds_width" key={token}>
                                <span
                                    className="ds_width_bar"
                                    style={{
                                        width: `calc(var(${token}) / 872px * 100%)`,
                                    }}
                                />
                                <span className="ds_width_label">
                                    <code>{token}</code>
                                    <span className="ds_scale_meta">
                                        {size}px · {label}
                                    </span>
                                </span>
                            </div>
                        ))}
                    </div>
                </Demo>
            </Section>

            <Section
                id="motion"
                title="Motion"
                description="Hover is one soft color fade; anything that opens and closes runs the same path in the same time both ways. Reduced motion sets every duration to 0."
            >
                <Demo title="Durations" stack>
                    <div className="ds_scale">
                        {MOTION.map(([token, value, use]) => (
                            <div className="ds_scale_row" key={token}>
                                <code>{token}</code>
                                <span className="ds_scale_meta">
                                    {value} · {use}
                                </span>
                            </div>
                        ))}
                    </div>
                </Demo>
                <Demo title="Curves" stack>
                    <div className="ds_scale">
                        {EASINGS.map(([token, use]) => (
                            <div className="ds_scale_row" key={token}>
                                <code>{token}</code>
                                <span className="ds_scale_meta">{use}</span>
                            </div>
                        ))}
                    </div>
                </Demo>
                <Demo
                    title="Press"
                    note="@include pressable · every button, chip, tab"
                >
                    <PrimaryButton>Hold me</PrimaryButton>
                    <ActionButton>Hold me</ActionButton>
                    <IconButton label="Settings">
                        <SettingsIcon />
                    </IconButton>
                </Demo>
            </Section>

            <Section
                id="surface"
                title="Surfaces"
                description="Three surfaces. Separation comes from fill and 1px borders. Floating is --bg-elevated with a border: menus at 78% with a blur and --shadow-menu, modals and drawers solid with --shadow-modal."
            >
                <div className="ds_surfaces">
                    <div className="ds_surface ds_surface_page">
                        <h3>Page</h3>
                        <small>--bg</small>
                    </div>
                    <div className="ds_surface card">
                        <h3>Card</h3>
                        <small>.card · @include card · --bg-subtle</small>
                    </div>
                    <div className="ds_surface ds_surface_floating">
                        <h3>Floating</h3>
                        <small>.overlay_surface · menus, modals, toasts</small>
                    </div>
                </div>
            </Section>

            <Section
                id="buttons"
                title="Buttons"
                description="Three kinds: primary (one per view), secondary and quiet. Cancel is secondary and sits left of the primary; red only for destructive actions."
            >
                <Demo title="Variants">
                    <PrimaryButton>Publish</PrimaryButton>
                    <ActionButton>Cancel</ActionButton>
                    <ActionButton variant="quiet">
                        <CrossIcon />
                        Clear filter
                    </ActionButton>
                    <DangerButton>
                        <DeleteIcon />
                        Delete post
                    </DangerButton>
                    <DangerButton isActive>Delete</DangerButton>
                </Demo>
                <Demo title="Sizes" note="size: sm · md">
                    <PrimaryButton size="sm">Small</PrimaryButton>
                    <PrimaryButton>Medium</PrimaryButton>
                    <ActionButton size="sm">Small</ActionButton>
                    <ActionButton>Medium</ActionButton>
                </Demo>
                <Demo title="States" note="isLoading · disabled">
                    <div className="ds_states">
                        <span />
                        <span className="ds_states_head">Default</span>
                        <span className="ds_states_head">Loading</span>
                        <span className="ds_states_head">Disabled</span>
                        {BUTTON_KINDS.map(([name, Button]) => (
                            <Fragment key={name}>
                                <span className="ds_states_head">{name}</span>
                                <span>
                                    <Button>Save</Button>
                                </span>
                                <span>
                                    <Button isLoading>Save</Button>
                                </span>
                                <span>
                                    <Button disabled>Save</Button>
                                </span>
                            </Fragment>
                        ))}
                    </div>
                </Demo>
                <Demo title="With icon">
                    <PrimaryButton>
                        <PlusIcon />
                        <span>New post</span>
                    </PrimaryButton>
                    <ActionButton>
                        <ShareIcon />
                        <span>Share</span>
                    </ActionButton>
                    <CopyButton text="https://scribo.pp.ua">
                        Copy link
                    </CopyButton>
                    <CopyValue
                        text="6b2c34cd4abe657cf3d6d96c"
                        label="Copy the ID"
                        iconShown
                    />
                </Demo>
                <Demo
                    title="Icon buttons"
                    note="IconButton label=… size: md · sm"
                >
                    <IconButton label="Settings">
                        <SettingsIcon />
                    </IconButton>
                    <IconButton label="Notifications" active>
                        <NotificationIcon />
                    </IconButton>
                    <IconButton label="More">
                        <ThreeDotsIcon />
                    </IconButton>
                    <IconButton label="Close">
                        <CrossIcon />
                    </IconButton>
                    <span className="ds_demo_divider" aria-hidden="true" />
                    <IconButton label="Settings" size="sm">
                        <SettingsIcon />
                    </IconButton>
                    <IconButton label="Notifications" size="sm" active>
                        <NotificationIcon />
                    </IconButton>
                    <IconButton label="More" size="sm">
                        <ThreeDotsIcon />
                    </IconButton>
                    <IconButton label="Close" size="sm">
                        <CrossIcon />
                    </IconButton>
                </Demo>
                <Demo title="Chips" note="ChipButton isActive">
                    {['design', 'frontend', 'release', 'notes'].map((chip) => (
                        <ChipButton
                            key={chip}
                            isActive={chips.includes(chip)}
                            onClick={() => toggleChip(chip)}
                        >
                            {`#${chip}`}
                        </ChipButton>
                    ))}
                    <ChipButton disabled>Disabled</ChipButton>
                </Demo>
                <Demo title="Dialog footer" note="Cancel left, action right">
                    <div className="ds_footer_demo">
                        <ActionButton onClick={() => setConfirmOpen(false)}>
                            Cancel
                        </ActionButton>
                        <DangerButton onClick={() => setConfirmOpen(true)}>
                            Delete post
                        </DangerButton>
                    </div>
                </Demo>
            </Section>

            <Section
                id="forms"
                title="Forms"
                description="Every field and the secondary button share --bg-elevated and --border-strong."
            >
                <Demo title="Field and input" stack>
                    <div className="ds_form">
                        <Field
                            title="Email"
                            hint="Replies come to this address."
                            error={emailError}
                        >
                            <InputField
                                type="email"
                                placeholder="you@example.com"
                                value={email}
                                error={emailError}
                                onChange={(event: any) =>
                                    setEmail(event.target.value)
                                }
                            />
                        </Field>
                        <Field
                            title="Password"
                            aside={
                                <a className="link" href="#forms">
                                    Forgot password?
                                </a>
                            }
                        >
                            <InputField
                                type="password"
                                value={password}
                                onChange={(event: any) =>
                                    setPassword(event.target.value)
                                }
                            />
                        </Field>
                        <Field title="Search">
                            <InputField
                                icon={<SearchIcon />}
                                placeholder="Search posts and people"
                                value={search}
                                onChange={(event: any) =>
                                    setSearch(event.target.value)
                                }
                                onClear={() => setSearch('')}
                            />
                        </Field>
                        <Field title="Subject">
                            <DropDown
                                options={DROPDOWN_OPTIONS}
                                value={kind}
                                onChange={setKind}
                            />
                        </Field>
                        <Field title="Bio">
                            <InputField
                                isMultiline
                                multilineRows={3}
                                placeholder="A few words about you"
                            />
                        </Field>
                        <Field title="Error state" error="Enter a valid email">
                            <InputField value="not-an-email" error readOnly />
                        </Field>
                        <Field title="Success state" success="Passwords match">
                            <InputField
                                type="password"
                                value="password"
                                success
                                readOnly
                            />
                        </Field>
                        <Field
                            title="Rules"
                            rules={[
                                { text: 'At least 8 characters', met: true },
                                {
                                    text: 'Different from the current password',
                                    met: false,
                                },
                            ]}
                        >
                            <InputField type="password" />
                        </Field>
                        <Field title="Rounded">
                            <InputField
                                rounded
                                icon={<SearchIcon />}
                                placeholder="Search in this chat"
                                value={search}
                                onChange={(event: any) =>
                                    setSearch(event.target.value)
                                }
                                onClear={() => setSearch('')}
                            />
                        </Field>
                        <Field title="Disabled">
                            <InputField value="Read only" disabled />
                        </Field>
                    </div>
                </Demo>
                <Demo title="Choice">
                    <label className="ds_inline">
                        <Toggle checked={toggle} onChange={setToggle} />
                        <span>Email notifications</span>
                    </label>
                    <label className="ds_inline">
                        <Toggle checked={false} onChange={() => {}} disabled />
                        <span>Disabled</span>
                    </label>
                    <Checkbox
                        checked={checked}
                        onChange={setChecked}
                        label="Remember me"
                    />
                    <Checkbox
                        checked={false}
                        onChange={() => {}}
                        label="Disabled"
                        disabled
                    />
                </Demo>
                <Demo title="Choice cards" note="ChoiceCards" stack>
                    <ChoiceCards
                        label="Topic"
                        options={CHOICE_OPTIONS}
                        value={choice}
                        onChange={setChoice}
                    />
                </Demo>
                <Demo
                    title="File"
                    note="DropFile variant='file', fileNote"
                    stack
                >
                    <DropFile
                        variant="file"
                        value={file}
                        fileNote="Ready to upload"
                        fileTypes="Any file up to 4 MB"
                        onChange={setFile}
                    />
                </Demo>
                <Demo
                    title="Avatar without a picture"
                    note="UserAvatar · initials, or a person icon without a name"
                >
                    <UserAvatar data={{ nick_name: 'dev-admin' }} size={56} />
                    <UserAvatar data={{ nick_name: 'maks' }} size={36} online />
                    <UserAvatar data={{ title: 'Book club' }} size={24} />
                    <UserAvatar data={null} size={36} />
                </Demo>
                <Demo title="Code" note="OtpInput">
                    <OtpInput value={otp} onChange={setOtp} />
                </Demo>
                <Demo title="Selects and pickers" stack>
                    <div className="ds_form">
                        <Field title="Search select" hint="SearchSelect">
                            <SearchSelect
                                options={SELECT_OPTIONS}
                                value={topic}
                                placeholder="Choose a topic"
                                onChange={setTopic}
                            />
                        </Field>
                        <Field
                            title="Pinned multiple"
                            hint="SearchSelect multiple='pinned'"
                        >
                            <SearchSelect
                                multiple="pinned"
                                options={SELECT_OPTIONS}
                                value={topics}
                                placeholder="All topics"
                                onChange={setTopics}
                            />
                        </Field>
                        <Field title="Multi select" hint="MultiSelect, chips">
                            <MultiSelect
                                options={SELECT_OPTIONS}
                                value={tags}
                                placeholder="Add tags"
                                onChange={(next) => setTags(next)}
                            />
                        </Field>
                        <Field
                            title="Grouped dropdown"
                            hint="DropDown, options with nested options"
                        >
                            <DropDown
                                options={NESTED_OPTIONS}
                                value={stage}
                                onChange={setStage}
                            />
                        </Field>
                        <Field title="Date and time" hint="DateTimeField">
                            <DateTimeField
                                value={dateTime}
                                onChange={setDateTime}
                                placeholder="Pick a date"
                            />
                        </Field>
                    </div>
                </Demo>
            </Section>

            <Section
                id="overlays"
                title="Overlays"
                description="Menus and popovers float on the menu surface; modals, drawers, Cmd+K and the media viewer share one backdrop: --overlay and a blur."
            >
                <Demo title="Popup menu" note="Popup body=[[…], […]]">
                    <Popup body={popupBody}>
                        <IconButton label="Post actions">
                            <ThreeDotsIcon />
                        </IconButton>
                    </Popup>
                    <small>
                        Sections split by a hairline. type: &apos;submenu&apos;
                        opens a nested level, type: &apos;dropdown&apos; picks a
                        value, type: &apos;danger&apos; is red.
                    </small>
                </Demo>
                <Demo title="Flyout" note="Hover card">
                    <Flyout
                        placement="bottom-start"
                        content={
                            <div className="ds_flyout">
                                <h3>Flyout</h3>
                                <p>
                                    Opens on hover, stays open while the pointer
                                    moves into it.
                                </p>
                            </div>
                        }
                    >
                        <ActionButton>Hover me</ActionButton>
                    </Flyout>
                </Demo>
                <Demo title="Tooltip">
                    <Tooltip text="Opens on hover and keyboard focus">
                        <ActionButton>Hover me</ActionButton>
                    </Tooltip>
                </Demo>
                <Demo title="Modal" note="showModalWindow({ … })">
                    <ActionButton onClick={() => openModal('dialog')}>
                        Dialog
                    </ActionButton>
                    <ActionButton onClick={() => openModal('window')}>
                        Window
                    </ActionButton>
                </Demo>
                <Demo title="Drawer" note="Bottom sheet on phones">
                    <ActionButton onClick={() => setDrawerOpen(true)}>
                        Open drawer
                    </ActionButton>
                </Demo>
                <Demo title="Confirm dialog" note="tone='danger'">
                    <DangerButton onClick={() => setConfirmOpen(true)}>
                        Delete post
                    </DangerButton>
                </Demo>
            </Section>

            <Section
                id="navigation"
                title="Navigation"
                description="One Tabs component. Underline switches sections of a page; segmented switches a view, a mode or a period in place."
            >
                <Demo title="Tabs" note="variant='underline'" stack>
                    <Tabs
                        label="Profile"
                        activeKey={tab}
                        onChange={setTab}
                        items={[
                            { key: 'posts', title: 'Posts' },
                            { key: 'saved', title: 'Saved', badge: 3 },
                            { key: 'likes', title: 'Likes', dot: true },
                        ]}
                    />
                </Demo>
                <Demo title="Segmented" note="variant='segmented'" stack>
                    <Tabs
                        label="Filter"
                        variant="segmented"
                        activeKey={pillTab}
                        onChange={setPillTab}
                        items={[
                            { key: 'all', title: 'All' },
                            { key: 'mentions', title: 'Mentions' },
                            { key: 'replies', title: 'Replies' },
                        ]}
                    />
                </Demo>
                <Demo title="Segmented, full width" note="fill" stack>
                    <Tabs
                        label="Period"
                        variant="segmented"
                        fill
                        activeKey={segment}
                        onChange={setSegment}
                        items={['Day', 'Week', 'Month'].map((title, index) => ({
                            key: index,
                            title,
                        }))}
                    />
                </Demo>
                <Demo title="Count badge" note="CountBadge value · overlay">
                    <CountBadge value={3} />
                    <CountBadge value={42} />
                    <CountBadge value={150} />
                    <CountBadge value={3} overlay />
                    <CountBadge value={150} overlay />
                </Demo>
            </Section>

            <Section
                id="feedback"
                title="Feedback"
                description="Tone colors come from the status tokens; tints are derived with relative color syntax."
            >
                <Demo title="Pills" note="tone">
                    <Pill>Neutral</Pill>
                    <Pill tone="info">Info</Pill>
                    <Pill tone="success" icon={<TickCircleIcon />}>
                        Reviewed
                    </Pill>
                    <Pill tone="success" dot>
                        Current
                    </Pill>
                    <Pill tone="warning">In review</Pill>
                    <Pill tone="danger">Rejected</Pill>
                </Demo>
                <Demo title="Banners" stack>
                    <Banner icon={<InfoIcon />}>
                        Your post is saved as a draft.
                    </Banner>
                    <Banner tone="success" icon={<TickCircleIcon />}>
                        Email confirmed.
                    </Banner>
                    <Banner
                        tone="warning"
                        icon={<WarningIcon />}
                        action={
                            <a className="link" href="#feedback">
                                Review
                            </a>
                        }
                    >
                        Two sessions are signed in from new devices.
                    </Banner>
                    <Banner tone="danger" icon={<WarningIcon />}>
                        The post could not be published.
                    </Banner>
                </Demo>
                <Demo title="Toasts" note="showToast({ type, message })">
                    {(
                        [
                            ['info', 'Link copied'],
                            ['success', 'Post published'],
                            ['warning', 'Draft not saved yet'],
                            ['error', 'Something went wrong'],
                        ] as const
                    ).map(([type, message]) => (
                        <ActionButton
                            key={type}
                            size="sm"
                            onClick={() => showToast({ type, message })}
                        >
                            {type}
                        </ActionButton>
                    ))}
                </Demo>
                <Demo title="Loading" note="Loading size · Skeleton">
                    <Loading size={16} />
                    <Loading size={24} />
                    <Loading size={40} />
                    <div className="ds_skeleton">
                        <Skeleton width={36} height={36} circle />
                        <div className="ds_skeleton_lines">
                            <SkeletonLines count={2} />
                        </div>
                    </div>
                </Demo>
                <Demo title="Empty state" stack>
                    <EmptyState
                        icon={PostIcon}
                        title="No posts yet"
                        hint="Posts you write will show up here."
                        action={
                            <PrimaryButton size="sm">
                                <PlusIcon />
                                <span>New post</span>
                            </PrimaryButton>
                        }
                    />
                </Demo>
            </Section>

            <Section
                id="data"
                title="Data"
                description="Rows separated by hairlines, an icon tile, title, description and trailing content."
            >
                <Demo title="Panel" stack>
                    <Panel title="Account" hint="Settings rows use PanelRow">
                        <PanelRow
                            icon={<SecurityIcon />}
                            title="Password"
                            description="Changed 2 months ago"
                            trailing={<Pill tone="success">Strong</Pill>}
                        />
                        <PanelRow
                            icon={<NotificationIcon />}
                            title="Notifications"
                            description="Email and push"
                            trailing={
                                <Toggle checked={toggle} onChange={setToggle} />
                            }
                        />
                        <PanelRow
                            icon={<DeleteIcon />}
                            title="Delete account"
                            description="This cannot be undone"
                            danger
                            onClick={() => setConfirmOpen(true)}
                        />
                    </Panel>
                </Demo>
                <Demo title="Meta grid" stack>
                    <MetaGrid
                        items={[
                            {
                                label: 'Created',
                                value: '12 Dec 2026',
                                icon: <CalendarIcon />,
                            },
                            {
                                label: 'Subject',
                                value: 'Question',
                                icon: <TagIcon />,
                            },
                            {
                                label: 'Status',
                                value: <Pill tone="warning">In review</Pill>,
                            },
                            { label: 'Empty values', value: '' },
                        ]}
                    />
                </Demo>
                <Demo title="Table" note="DataTable, sortable columns" stack>
                    <DataTable
                        ariaLabel="Posts"
                        columns={TABLE_COLUMNS}
                        rows={TABLE_ROWS}
                        rowKey={(row) => row.id}
                        defaultSort={{ key: 'views', order: 'desc' }}
                    />
                </Demo>
                <Demo
                    title="Table, loading"
                    note="loading · skeletonRows"
                    stack
                >
                    <DataTable
                        ariaLabel="Posts, loading"
                        columns={TABLE_COLUMNS}
                        rows={[]}
                        rowKey={(row) => row.id}
                        loading
                        skeletonRows={3}
                    />
                </Demo>
                <Demo title="Pagination" note="Pagination limit={1}" stack>
                    <Pagination content={PAGE_ITEMS} limit={1}>
                        {(items: string[]) => (
                            <div className="ds_page_items">
                                {items.map((item) => (
                                    <span key={item}>{item}</span>
                                ))}
                            </div>
                        )}
                    </Pagination>
                </Demo>
            </Section>

            <Drawer
                open={drawerOpen}
                onClose={() => setDrawerOpen(false)}
                title="Post settings"
                subtitle="Side panel on desktop, bottom sheet on phones"
                footer={
                    <>
                        <ActionButton onClick={() => setDrawerOpen(false)}>
                            Cancel
                        </ActionButton>
                        <PrimaryButton onClick={() => setDrawerOpen(false)}>
                            Save
                        </PrimaryButton>
                    </>
                }
            >
                <Panel>
                    <PanelRow
                        icon={<NotificationIcon />}
                        title="Notify followers"
                        trailing={
                            <Toggle checked={toggle} onChange={setToggle} />
                        }
                    />
                    <PanelRow
                        icon={<TagIcon />}
                        title="Topic"
                        description="Design"
                    />
                </Panel>
            </Drawer>

            <ConfirmDialog
                open={confirmOpen}
                title="Delete post?"
                text="The post and its comments will be removed. This cannot be undone."
                cancelLabel="Cancel"
                confirmLabel="Delete"
                onCancel={() => setConfirmOpen(false)}
                onConfirm={() => {
                    setConfirmOpen(false);
                    showToast({
                        type: 'success',
                        message: 'Nothing was deleted, it is a demo',
                    });
                }}
            />
        </div>
    );
};

export default DesignSystem;
