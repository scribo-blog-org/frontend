# Scribo design system

A clean card-and-pill interface: neutral grays, one blue accent for links, Geist, soft radii and quiet surfaces. Everything is plain SCSS and CSS custom properties; there is no CSS-in-JS and no utility framework.

The live reference is the page at **`/design-system`** (`src/views/DesignSystem`). It renders every token and component from this document with the real code, in both themes.

## Where things live

| File | What it holds |
| --- | --- |
| `src/styles/variables.scss` | theme-independent tokens on `:root`: gray scale, fonts, spacing, radii, type sizes, control heights, page widths, z-index |
| `src/styles/theme.scss` | semantic colors on `body`, overridden on `body.dark-theme` |
| `src/styles/helpers.scss` | mixins: `screen`, `hover`, `page-column`, `empty-note`, `action-row`, `action-button`, `glass-bar`, `count-badge`, `field-font`, `use-transition` |
| `src/styles/overlaySurface.scss` | `menu-surface` and `overlay-surface-enter` for menus, popovers, dropdowns |
| `src/styles/common.scss` | resets, base typography, `.section`, `.float_section`, `.link`, `.hashtag`, `.mention` |
| `src/components/Ui` | the component kit, re-exported from `src/components/Ui/index.ts` |
| `src/layouts` | page shells: `AppShell`, `DefaultContainer`, `FullContainer`, `PageLayout`, `SplitLayout`, `PageAside` |

## Rules

1. **Use a semantic token, never a raw value.** Colors come from `--bg*`, `--fg*`, `--border*`, `--inverse-*` and the status tokens. Hex values belong only in `variables.scss` and `theme.scss`.
2. **Both themes or none.** A new color token gets a light value on `body` and, if the derived value does not work on dark, an override on `body.dark-theme`.
3. **Outer spacing belongs to layouts.** Pages never set their own outer margins, `max-width` or bottom inset for the mobile nav. Vertical rhythm comes from `PageLayout` (24/48 desktop, 20/32 mobile), horizontal from `DefaultContainer` (60 desktop, 16 mobile). A cramped page is fixed in `src/layouts`, not in that page.
4. **Page width is picked, not invented.** A page either fills the container (`--page-width`, 872) or narrows itself with `@include page-column(var(--page-width-medium))` (720) or `page-column()` (560).
5. **Fields and secondary buttons share one surface.** Inputs, dropdowns, search selects, date pickers, text editors and secondary buttons use `--input-background-color` with `--input-outline-color`.
6. **No one-off highlighted cards.** If a block gets a card surface, its siblings of the same kind get it too.
7. **Cancel is neutral, red is destructive.** Cancel is an `ActionButton` placed left of the primary. `DangerButton` only for removing or discarding.
8. **One control scale.** A button never sits lower than the field next to it: buttons 30/36/40, fields 32/40/48.
9. **Motion is short and respects reduced motion.** 300 ms ease for color changes, `cubic-bezier(0.16, 1, 0.3, 1)` for surfaces that enter. Every animation has a `prefers-reduced-motion` fallback.

## Color

### Gray scale

`--gray-1` (`#0a0a0a`) to `--gray-18` (`#ffffff`). Used only to define semantic tokens.

| Token | Value | Token | Value |
| --- | --- | --- | --- |
| `--gray-1` | `#0a0a0a` | `--gray-10` | `#bdbdbd` |
| `--gray-2` | `#111111` | `--gray-11` | `#cfcfcf` |
| `--gray-3` | `#171717` | `--gray-12` | `#dedede` |
| `--gray-4` | `#1f1f1f` | `--gray-13` | `#e8e8e8` |
| `--gray-5` | `#262626` | `--gray-14` | `#ededed` |
| `--gray-6` | `#3d3d3d` | `--gray-15` | `#f4f4f4` |
| `--gray-7` | `#666666` | `--gray-16` | `#f7f7f7` |
| `--gray-8` | `#7a7a7a` | `--gray-17` | `#fafafa` |
| `--gray-9` | `#a1a1a1` | `--gray-18` | `#ffffff` |

### Semantic tokens

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--bg-shell` | `#f4f4f4` | `#111111` | behind the rounded main panel; the sidebar sits on it |
| `--bg` | `#ffffff` | `#1a1a1a` | the main panel, pages, modals |
| `--bg-subtle` | `#fafafa` | `#242424` | sections, icon tiles, skeletons |
| `--bg-raised` | `#ffffff` | `#2a2a2a` | rows lifted above `--bg` |
| `--bg-hover` | `rgba(0,0,0,.04)` | `rgba(255,255,255,.06)` | hover fill |
| `--bg-active` | `rgba(0,0,0,.07)` | `rgba(255,255,255,.1)` | pressed / selected fill |
| `--border` | `#ededed` | `#292929` | dividers, quiet outlines |
| `--border-strong` | `#dedede` | `#363636` | field outlines, menus |
| `--fg` | `#0a0a0a` | `#ededed` | text, icons |
| `--fg-muted` | `#666666` | `#a0a0a0` | secondary text, inactive icons |
| `--fg-subtle` | `#a1a1a1` | `#808080` | placeholders, footnotes |
| `--inverse-bg` | `#0a0a0a` | `#e2e2e2` | primary buttons, active chips |
| `--inverse-fg` | `#ffffff` | `#161616` | text on `--inverse-bg` |
| `--accent-blue` | `#1b73fb` | `#5b9bff` | links, hashtags, mentions, unread badges |
| `--danger` | `#e5484d` | `#ff6369` | errors, destructive actions |
| `--success` | `#2f9e44` | `#5ccf75` | confirmations |
| `--warning` | `#d97706` | `#f5a524` | warnings |
| `--input-background-color` | `--bg` | `#1f1f1f` | every field and secondary button |
| `--overlay` | `rgba(0,0,0,.4)` | `rgba(0,0,0,.45)` | modal backdrop, with `blur(8px)` |

Status colors have tinted backgrounds: `--success-background-color`, `--warning-background-color`, `--error-background-color` (10–12 % alpha). `Pill` and `Banner` derive their tint from the tone color with relative color syntax, so they need no extra tokens.

The long tail of component tokens in `theme.scss` (`--submit-button-*`, `--switcher-bar-*`, `--toggle-*`, `--popup-*`…) maps back to the tokens above. Prefer the base token in new code; add a component token only when the two themes need different mappings.

## Typography

Font: **Geist** 400/500/600 (`@fontsource/geist`) through `--font-sans`; Cyrillic falls back to the system font glyph by glyph. Code: `--font-mono`.

| Token | Size | Use |
| --- | --- | --- |
| `--text-kicker` | 11px | count badges, overlines |
| `--text-xs` | 12px | `small`, hints, pills, meta |
| `--text-sm` | 13px | small buttons, panel titles, banners |
| `--text-md` | 14px | body, `p`, buttons, fields (16px on phones so iOS does not zoom) |
| `--text-lg` | 16px | `h2`, `.kicker`, empty state title |
| `--text-xl` | 22px | large numbers |
| `--text-2xl` | 24px | `h1`, page titles |

| Element | Size | Weight | Tracking | Line height |
| --- | --- | --- | --- | --- |
| `h1` | 24 | 600 | -0.025em | 1.25 |
| `h2`, `.kicker` | 16 | 600 | -0.02em | 1.3 |
| `h3` | 14 | 600 | 0 | 1.35 |
| `p` | 14 | 400 | 0 | 1.5 |
| `small` | 12 | 400, `--fg-muted` | 0 | 1.4 |

Buttons and labels are weight 500. Text links use the `.link` class: accent blue, 500, underline on hover.

## Spacing, radius, size

| Spacing | | Radius | | Control height | |
| --- | --- | --- | --- | --- | --- |
| `--space-1` | 4px | `--radius-sm` | 8px | `--control-height-sm` | 32px |
| `--space-2` | 8px | `--radius` | 12px | `--control-height` | 40px |
| `--space-3` | 12px | `--radius-lg` | 16px | `--control-height-lg` | 48px |
| `--space-4` | 16px | pill | 999px | `--button-height-sm` | 30px |
| `--space-5` | 24px | | | `--button-height` | 36px |
| `--space-6` | 32px | | | `--button-height-lg` | 40px |

Layout constants: `--page-width` 872, `--page-width-medium` 720, `--page-width-narrow` 560, `--page-aside-width` 288, `--page-aside-gap` 48, `--app-sidebar-width` 240, `--header-height` 80 / 60 mobile, `--mobile-nav-height` 78.

Breakpoint: one, `@include screen()` = `max-width: 768px`. Hover styles go through `@include hover`, so touch screens never get sticky hover.

## Surfaces and elevation

| Surface | How | Use |
| --- | --- | --- |
| Page | `--bg` | default |
| Section | `.section`: `--bg-subtle`, `--radius`, 24×28 padding (16×20 on phones) | grouped settings, cards |
| Float section | `.float_section`: translucent `--float-section-background-color`, 1px `--border-strong`, `--radius-sm` | toasts, dropdown lists |
| Menu | `@include menu-surface`: translucent, `blur(48px) saturate(180%)`, `--shadow-menu`, 12px radius | context menus, popovers |
| Glass bar | `@include glass-bar`: 72 % `--bg`, `blur(16px)` | sticky headers |
| Modal | `--modal-window-body-background-color`, `--shadow-modal` (none on dark), over `--overlay` + `blur(8px)` | dialogs |

Shadows: `--shadow-menu` and `--shadow-modal`. Nothing else casts a shadow; separation comes from fill and 1px borders.

## Components

All from `@/components/Ui` unless noted.

### Buttons

| Component | Look | When |
| --- | --- | --- |
| `PrimaryButton` | filled `--inverse-bg` | the one main action of a view |
| `ActionButton` | input fill + outline | secondary actions, Cancel |
| `CancelButton` | quiet, with a cross icon | clearing a filter or a selection |
| `DangerButton` | red | delete, discard, leave |
| `IconButton` | round, icon only, needs `label` | close, menus, header actions |
| `ChipButton` | pill; `isActive` turns it inverse; `variant="quiet"` | filters, tags |
| `CopyButton` | `ActionButton` that turns green with a drawn tick | copying links and codes |

Shared props: `size` (`sm` · `md` · `lg`), `isLoading` (shows a loader, keeps the width), `disabled`, `type`.

### Form controls

| Component | Notes |
| --- | --- |
| `Field` | label, control, then hint or error; `aside` sits on the label line; an error replaces the hint without changing height |
| `InputField` | input or textarea (`isMultiline`); `icon` on the left, `end` on the right; `type="password"` adds show/hide; `confirmed`, `blocked`, `error` |
| `DropDown` | `options: { value, name, icon? }[]`, `value`, `onChange` |
| `SearchSelect`, `MultiSelect` | searchable single / multiple choice |
| `DateTimeField` (`Ui/DateTimeField`) | date and time with the app's own calendar popover |
| `DateTimePicker` | native date and time input in the input surface |
| `TextEditorField` | Lexical editor with hashtags and mentions |
| `Toggle` | switch; `checked`, `onChange(checked)` |
| `Checkbox` | rounded box with a tick; `label` or `aria-label` |
| `OtpInput` | split code input, pastes whole codes |
| `DropFile` | file drop zone |

### Navigation and grouping

| Component | Notes |
| --- | --- |
| `Tabs` | `items: { key, title, icon?, badge?, dot? }[]`; `variant="underline"` (default) or `"pill"` |
| `SwitchBar` | segmented control with a sliding indicator; `items`, `activeIndex`, `onChange(index)` |
| `Pagination` | client-side (`content` + `limit`) or server (`page`, `pagesCount`, `onPageChange`) |
| `Panel`, `PanelRow` | titled list of rows with icon, title, description and trailing content; `danger`, `onClick` |
| `MetaGrid` | label / value grid that drops empty values |
| `PageHeader` (`@/components/PageHeader`) | page title, description, actions; omit the title when it only repeats the sidebar item |

### Feedback

| Component | Notes |
| --- | --- |
| `Pill` | `tone`: `neutral` · `info` · `success` · `warning` · `danger` |
| `Banner` | inline notice with the same tones, optional `icon` and `action` |
| `Toast` | global, through `showToast({ type, message })` from `AppContext`; `type`: `info` · `success` · `error` · `warning` |
| `Tooltip` | `text`, opens on hover and on keyboard focus |
| `Loading` | ring loader, `size` in px |
| `Skeleton`, `SkeletonLines`, `PostSkeleton`… (`Ui/Skeleton`) | placeholders; wrap in `SkeletonGate` so fast loads do not flash |
| `EmptyState` | `icon`, `title`, `hint`, `action`, `size` |

### Overlays

| Component | Notes |
| --- | --- |
| `Popup` | menu on the menu surface; `body` is an array of sections, each an array of `{ title, icon, onClick, type? }`; `type: 'danger'` is red |
| `Flyout` | hover card: `children` is the trigger, `content` the card |
| `ModalWindow` | the global modal, opened with `showModalWindow({ title, subtitle, content, footer, size })` from `AppContext` and closed with `requestCloseModal()` |
| `Drawer` | side panel on desktop, bottom sheet on phones; `open`, `onClose`, `title`, `footer` |
| `ConfirmDialog` | confirmation on top of anything; `tone="danger"` (default) or `"primary"` |

Footers: Cancel (`ActionButton`) on the left, the action on the right.

- Modal `footer` option: the window draws its own bar and top line; put the buttons in `<div className="modal_window_body_footer_actions">`, an optional hint goes before it.
- Drawer `footer` prop: pass the buttons as they are, the drawer lays them out.
- `ModalFooter` is for a form that keeps its buttons inside `content`: it sticks to the bottom of the scrolling content. Never put it into `footer`, or the window gets two lines.

## Icons

SVGs in `src/assets/svg`, imported as React components through SVGR (`import TagIcon from '@/assets/svg/tag.svg'`). They draw with `currentColor`, so they take the text color. Sizes: 14 in small buttons, 16 in buttons, rows and actions, 20 in empty states.

## Writing

Sentence case everywhere: "Create post", not "Create Post". Buttons name the action ("Save", "Delete post"), not "OK". Errors say what to do ("Enter a valid email").

## Adding something new

1. Look for an existing component in `src/components/Ui` first.
2. Style it with tokens and the mixins above; give it a `.scss` next to the component, with BEM-ish `block_element` class names.
3. Add a demo to `/design-system` and a row to this file.
