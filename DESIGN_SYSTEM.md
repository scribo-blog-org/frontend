# Scribo design system

A clean card-and-pill interface: neutral grays, one blue accent for links, Geist, soft radii and quiet surfaces. Everything is plain SCSS and CSS custom properties; there is no CSS-in-JS and no utility framework.

The live reference is the page at **`/design-system`** (`src/views/DesignSystem`). It renders every token and component from this document with the real code, in both themes.

## Where things live

| File                             | What it holds                                                                                                                                                               |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/styles/variables.scss`      | theme-independent tokens on `:root`: gray scale, fonts, spacing, radii, type sizes, control heights, motion, page widths, z-index                                           |
| `src/styles/theme.scss`          | semantic colors on `body`, overridden on `body.dark-theme`                                                                                                                  |
| `src/styles/helpers.scss`        | mixins: `screen`, `hover`, `page-column`, `empty-note`, `action-row`, `action-button`, `glass-bar`, `count-badge`, `field-font`, `use-transition`, `pressable`, `card`      |
| `src/styles/overlaySurface.scss` | `overlay-surface` and `overlay-surface-enter` for menus, popovers, dropdowns, toasts; `modal-backdrop`, `modal-window-hidden` and `modal-window-shown` for everything modal |
| `src/styles/common.scss`         | resets, base typography, `.card` (old name `.section`), `.overlay_surface`, `.link`, `.hashtag`, `.mention`                                                                 |
| `src/components/Ui/button.scss`  | `ui-button`: the shared base of every text button (sizes, press, focus, loader)                                                                                             |
| `src/components/Ui`              | the component kit, re-exported from `src/components/Ui/index.ts`                                                                                                            |
| `src/layouts`                    | page shells: `AppShell`, `DefaultContainer`, `FullContainer`, `PageLayout`, `SplitLayout`, `PageAside`                                                                      |

## Rules

1. **Use a semantic token, never a raw value.** Colors come from `--bg*`, `--fg*`, `--border*`, `--inverse-*` and the status tokens. Hex values belong only in `variables.scss` and `theme.scss`.
2. **Both themes or none.** A new color token gets a light value on `body` and, if the derived value does not work on dark, an override on `body.dark-theme`.
3. **Outer spacing belongs to layouts.** Pages never set their own outer margins, `max-width` or bottom inset for the mobile nav. Vertical rhythm comes from `PageLayout` (24/48 desktop, 20/32 mobile), horizontal from `DefaultContainer` (60 desktop, 16 mobile). A cramped page is fixed in `src/layouts`, not in that page.
4. **One page frame.** Every page uses one content width, `--page-width` 872 (`DefaultContainer`; a full-panel page such as Settings opts in with `@include page-column`); only the admin panel and messages fill the panel. The app sidebar is the only sidebar: a page with several parts (Settings, the admin panel) puts them into tabs in its bar (`TabsPage`), and the page keeps its one scroll. Pages have no title: the active sidebar item (main text color on `--bg-active`; same weight and outline icon as the rest, so nothing shifts) says where the user is. Inside a page only section titles, where there are several blocks. There is no footer: API, Design system, Dev blog and socials (`SITE_LINKS`) sit under the right column, in Settings → About below 1280px, and in Cmd+K.
5. **Fields and secondary buttons share one surface.** Inputs, dropdowns, search selects, date pickers, text editors and secondary buttons use `--bg-elevated` with `--border-strong`.
6. **No one-off highlighted cards.** If a block gets a card surface, its siblings of the same kind get it too.
7. **Cancel is neutral, red is destructive.** Cancel is an `ActionButton` placed left of the primary. `DangerButton` only for removing or discarding. Clearing a filter is not: it stays quiet and gray.
8. **Two control heights for buttons and fields together:** `--control-sm` 32 and `--control-md` 36 (default). A button and the field next to it take the same step, so they line up. There is no large button: the main action stands out by its fill.
9. **One duration for everything: `--dur`, 300 ms.** Hover, focus, checkbox, toggle, menus, modals, images and pages all take it, so nothing moves faster than its neighbour. Curves: `--ease` (`ease`) by default, `--ease-out` for menus and toasts popping in, `--ease-panel` for modals, drawers and sliding heights, `--ease-spring` for the online dot and reactions only. Do not add a second duration. Everything that can be pressed uses `@include pressable`, rows `@include row-press`. What opens and closes runs the same path both ways. Never `transition: all`. A timer in a component that waits for a transition outlasts it by a few frames (340): it starts before the transition. Raw times are left only for loops (loaders, skeletons, carets), delays and the dashboard bars. Reduced motion sets `--dur` to 0 in `variables.scss`, so components need no fallback of their own.
10. **One component per job.** One tab control (`Tabs`), one card surface (`.card` / `Panel`), one overlay surface, one counter (`CountBadge`). A second look for the same job is a variant of the first, not a new component.

## Color

### Gray scale

`--gray-1` (`#0a0a0a`) to `--gray-18` (`#ffffff`). Used only to define semantic tokens.

| Token      | Value     | Token       | Value     |
| ---------- | --------- | ----------- | --------- |
| `--gray-1` | `#0a0a0a` | `--gray-10` | `#bdbdbd` |
| `--gray-2` | `#111111` | `--gray-11` | `#cfcfcf` |
| `--gray-3` | `#171717` | `--gray-12` | `#dedede` |
| `--gray-4` | `#1f1f1f` | `--gray-13` | `#e8e8e8` |
| `--gray-5` | `#262626` | `--gray-14` | `#ededed` |
| `--gray-6` | `#3d3d3d` | `--gray-15` | `#f4f4f4` |
| `--gray-7` | `#5c5c5c` | `--gray-16` | `#f7f7f7` |
| `--gray-8` | `#6e6e6e` | `--gray-17` | `#fafafa` |
| `--gray-9` | `#a1a1a1` | `--gray-18` | `#ffffff` |

### Semantic tokens

| Token                          | Light                     | Dark                                | Use                                                                                                 |
| ------------------------------ | ------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------- |
| `--bg-shell`                   | `#f4f4f4`                 | `#111111`                           | behind the rounded main panel; the sidebar sits on it                                               |
| `--bg`                         | `#ffffff`                 | `#1a1a1a`                           | the main panel, pages                                                                               |
| `--bg-elevated`                | `--bg`                    | `#1f1f1f`                           | fields, secondary buttons, modals, drawers; menus and popovers at 78 % with a blur                  |
| `--bg-subtle`                  | `#f4f4f4`                 | `#242424`                           | cards, icon tiles, skeletons, tooltips                                                              |
| `--bg-table`                   | `#f4f4f4`                 | `#131313`                           | tables and the logs list, darker than the page                                                      |
| `--bg-hover`                   | `rgba(0,0,0,.04)`         | `rgba(255,255,255,.06)`             | state: hover, laid over any fill                                                                    |
| `--bg-active`                  | `rgba(0,0,0,.07)`         | `rgba(255,255,255,.1)`              | state: pressed / selected, laid over any fill                                                       |
| `--border`                     | `#ededed`                 | `#292929`                           | dividers, quiet outlines                                                                            |
| `--border-strong`              | `#dedede`                 | `#363636`                           | field outlines, menus                                                                               |
| `--fg`                         | `#0a0a0a`                 | `#ededed`                           | text, icons                                                                                         |
| `--fg-muted`                   | `#5c5c5c`                 | `#a0a0a0`                           | secondary text, inactive icons                                                                      |
| `--fg-subtle`                  | `#6e6e6e`                 | `#8c8c8c`                           | placeholders, footnotes; the lightest gray allowed for text                                         |
| `--inverse-bg`                 | `#0a0a0a`                 | `#e2e2e2`                           | primary buttons, active chips                                                                       |
| `--inverse-fg`                 | `#ffffff`                 | `#161616`                           | text on `--inverse-bg`                                                                              |
| `--accent-blue`                | `#0f5fe0`                 | `#5b9bff`                           | links, hashtags, mentions, unread dots                                                              |
| `--accent-blue-fill`           | `--accent-blue`           | `#2a6fdb`                           | fill under white text: counters over icons, the picked day                                          |
| `--selection-bg`               | `#333333`                 | `#e2e2e2`                           | behind selected text. Not tied to `--inverse-*`; one global `::selection` rule, never per component |
| `--selection-fg`               | `#f1f1f1`                 | `#161616`                           | selected text                                                                                       |
| `--danger`                     | `#c8292e`                 | `#ff6369`                           | errors, destructive actions                                                                         |
| `--danger-fill`                | `--danger`                | `#c44444`                           | filled destructive button (`DangerButton isActive`), with `--danger-fill-hover` and `--danger-fg`   |
| `--success`                    | `#1e7333`                 | `#5ccf75`                           | confirmations                                                                                       |
| `--warning`                    | `#a04904`                 | `#f5a524`                           | warnings                                                                                            |
| `--chart-bar`                  | `#a1a1a1`                 | `--fg`                              | bars of charts and timings; the bar under the pointer takes `--fg`                                  |
| `--bubble-in` / `--bubble-own` | `--bg-subtle` / `#e2e2e2` | `--bg-subtle` / `--fg` 10 % over it | incoming and own chat messages                                                                      |
| `--overlay`                    | `rgba(0,0,0,.6)`          | same                                | modal backdrop, with `blur(8px)`; use `@include modal-backdrop`                                     |

Text colors (`--fg*`, `--accent-blue` and the status colors) keep at least 4.5:1 on `--bg` and on `--bg-subtle` in both themes. The light theme has its own values, it is not the dark one inverted.

`Pill` and `Banner` derive their tint from the tone color with relative color syntax, so they need no extra tokens.

Component tokens in `theme.scss` stay only where the two themes need different mappings: `--segment-*` (segmented tabs), `--avatar-*` (avatar without a picture), `--modal-window-backdrop-filter`, `--swagger-*`. A component token that only repeats a base token is removed; use the base token.

## Typography

Font: **Geist** 400/500/600 (`@fontsource/geist`) through `--font-sans`; Cyrillic falls back to the system font glyph by glyph. Code: `--font-mono`.

| Token            | Size | Use                                                                              |
| ---------------- | ---- | -------------------------------------------------------------------------------- |
| `--text-meta`    | 12px | time, counters, hints, pills, `small`                                            |
| `--text-ui`      | 14px | menus, buttons, fields, tables, `p` (fields 16px on phones so iOS does not zoom) |
| `--text-body`    | 16px | posts, comments, messages, `h2`                                                  |
| `--text-lead`    | 18px | the bold first line of a post, which reads as its title (weight 600)             |
| `--text-title`   | 20px | section and dialog titles                                                        |
| `--text-heading` | 24px | `h1`, big numbers, auth screens                                                  |
| `--text-display` | 80px | the 404 code only                                                                |

| Element         | Size | Weight            | Tracking | Line height |
| --------------- | ---- | ----------------- | -------- | ----------- |
| `h1`            | 24   | 600               | -0.025em | 1.25        |
| `h2`, `.kicker` | 16   | 600               | -0.02em  | 1.3         |
| `h3`            | 14   | 600               | 0        | 1.35        |
| `p`             | 14   | 400               | 0        | 1.5         |
| `small`         | 12   | 400, `--fg-muted` | 0        | 1.4         |

Buttons and labels are weight 500. Text links use the `.link` class: accent blue, 500, underline on hover.

## Spacing, radius, size

| Spacing     |      | Radius          |                                      | Control height |                                         |
| ----------- | ---- | --------------- | ------------------------------------ | -------------- | --------------------------------------- |
| `--space-1` | 4px  | `--radius-xs`   | 6px: tags, badges, small tiles       | `--control-sm` | 32px: rows, tables, toolbars            |
| `--space-2` | 8px  | `--radius-sm`   | 8px: buttons, fields, menu items     | `--control-md` | 36px: default button and field          |
| `--space-3` | 12px | `--radius`      | 12px: cards, menus, segmented tracks | `--row-height` | 44px: table and log rows, not a control |
| `--space-4` | 16px | `--radius-lg`   | 16px: main panel, modals, drawers    |                |                                         |
| `--space-5` | 24px | `--radius-pill` | 999px: pills, avatars, round buttons |                |                                         |
| `--space-6` | 32px |                 |                                      |                |                                         |
| `--space-7` | 48px |                 |                                      |                |                                         |

Inside a group 8–12, between groups 24, between sections 48. Off-scale values (1–3px insets and hairlines aside) are a bug.

Layout constants: `--page-width` 872, `--page-aside-width` 288, `--page-aside-gap` 48, `--page-bar-height` 60, `--app-sidebar-width` 240, `--mobile-nav-height` 78.

Breakpoint: one, `@include screen()` = `max-width: 768px`. Hover styles go through `@include hover`, so touch screens never get sticky hover.

## Surfaces and elevation

| Surface   | How                                                                                                                                                                                                                                            | Use                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Page      | `--bg`                                                                                                                                                                                                                                         | default                                                                   |
| Card      | `.card` or `@include card` (`Panel` for lists of rows): `--bg-subtle`, `--radius`, 24 padding (16 on phones)                                                                                                                                   | grouped settings, dashboard blocks, side panels                           |
| Floating  | `--bg-elevated` + 1px `--border`. Menus: `.overlay_surface` or `@include overlay-surface` (78 %, blur, `--shadow-menu`, `--radius`). Modals and drawers: solid, `--shadow-modal` (none on dark), `--radius-lg`, over `--overlay` + `blur(8px)` | menus, popovers, dropdown lists, toasts, the mobile nav, dialogs, drawers |
| Glass bar | the `StickyBar` component: 92 % `--bg`, `blur(16px)`, hairline below while stuck. Never put the blur on by hand                                                                                                                                | everything the page scrolls under                                         |

Shadows: `--shadow-menu` and `--shadow-modal`. Nothing else casts a shadow; separation comes from fill and 1px borders.

## Components

All from `@/components/Ui` unless noted.

### Buttons

| Component                      | Look                                                                                                       | When                                                                            |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `PrimaryButton`                | filled `--inverse-bg`                                                                                      | the one main action of a view                                                   |
| `ActionButton`                 | input fill + outline                                                                                       | secondary actions, Cancel                                                       |
| `ActionButton variant="quiet"` | no fill, no outline                                                                                        | clearing a filter, low-key toolbar actions                                      |
| `DangerButton`                 | red text and icon, no outline, a red tint on hover                                                         | the way into a destructive action: end a session, log out, leave, remove a role |
| `DangerButton isActive`        | red fill, white text                                                                                       | the action itself in a confirmation: delete, restore, leave                     |
| `IconButton`                   | round, icon only, needs `label`; `size` md 36 (headers, toolbars, modals) · sm 32 (inside rows and tables) | close, menus, header actions                                                    |
| `ChipButton`                   | pill, 32 high; `isActive` turns it inverse (and sets `aria-pressed`)                                       | toggle filters, e.g. the services in runtime logs                               |
| `CopyButton`                   | `ActionButton` that turns green with a drawn tick                                                          | copying links and codes                                                         |

Shared props: `size` (`sm` 32 · `md` 36), `isLoading` (shows a loader, keeps the width, sets `aria-busy`), `disabled`, `type`. All text buttons share the `ui-button` mixin and `buttonClass()`, so a new button kind is a color variant, not a new set of sizes. `PrimaryButton`, `ActionButton` and `DangerButton` are looks of one `Button`; use it directly only when a button turns from one look into another (`FollowButton`: primary, action, danger on hover), so that the change fades.

### Form controls

| Component                                  | Notes                                                                                                                                                                                               |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Field`                                    | label, control, then hint or error; `aside` sits on the label line; an error replaces the hint without changing height                                                                              |
| `InputField`                               | input or textarea (`isMultiline`); `icon` on the left, `end` on the right; `onClear` adds the clear button (search and filter fields have it); `type="password"` adds show/hide; `blocked`, `error` |
| `DropDown`                                 | `options: { value, name, icon? }[]`, `value`, `onChange`                                                                                                                                            |
| `SearchSelect`, `MultiSelect`              | searchable single / multiple choice                                                                                                                                                                 |
| `DateTimeField` (`Ui/DateTimeField`)       | date and time with the app's own calendar popover                                                                                                                                                   |
| `TextEditorField`                          | Lexical editor with hashtags and mentions                                                                                                                                                           |
| `Toggle`                                   | switch; `checked`, `onChange(checked)`. Off: `--fg-muted` thumb on `--bg-active`; on: `--inverse-fg` on `--inverse-bg`; no shadow                                                                   |
| `Checkbox`                                 | rounded box with a tick; `label` or `aria-label`                                                                                                                                                    |
| `OtpInput`                                 | split code input, pastes whole codes                                                                                                                                                                |
| `DropFile`                                 | file drop zone for a picture; `variant="file"` takes any file and shows its name and `fileNote`                                                                                                     |
| `ChoiceCards`                              | one of a few options that need a line of explanation: radio cards in a row, stacked on phones                                                                                                       |
| `AvatarField` (`@/components/AvatarField`) | account picture: preview, Upload / Change photo, Remove; a file can be dropped on it                                                                                                                |

### Navigation and grouping

| Component                                      | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Tabs`                                         | the one tab control. `items: { key, title?, icon?, content?, label?, badge?, dot? }[]`, `activeKey`, `onChange(key)`. `variant="underline"` (default) for sections of a page, `"segmented"` for a view, mode or period switch; `fill` stretches the tabs to the full width                                                                                                                                                                                                                                                                                                                        |
| `StickyBar`                                    | the one bar the page scrolls under: feed tabs, section index, admin tabs with the controls of the open tab, the phone top bar (`fixed`). It is the first thing on its page, sits at the very top of the panel (over the page padding, so it does not move when the scroll starts) and spans all of it; the right column starts below it. `--page-bar-height` 60: 12 above and below a 36 control. A page never has two: controls of an admin tab go into the bar with `PageToolbar` (`TabsPage`), on phones they scroll away and the tabs stay. A tab that scrolls inside itself (logs) is `fill` |
| `CountBadge`                                   | unread counter; nothing for 0, `99+` above 99                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| `Highlight`                                    | marks what the search around it matched; the query comes from `HighlightProvider`, without one it is plain text                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `Steps`, `Step`                                | what happened, in order, on a line with points (log details, support request). `title`, `meta` on the right (date and time), `tone` colors the point                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `DataTable`                                    | rows on a grid with sortable columns; `loading` shows skeleton rows (`skeletonRows`, `skeleton` of a column)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Mention`                                      | the only way to show an @mention: a link with the profile card on hover (posts, comments, messages, support)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `Pagination`                                   | client-side (`content` + `limit`) or server (`page`, `pagesCount`, `onPageChange`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `Panel`, `PanelRow`                            | the card for lists: titled list of rows with icon, title, description and trailing content; `danger`, `onClick`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `MetaGrid`                                     | label / value grid that drops empty values                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `PageHeader` (`@/components/PageHeader`)       | title and description for the Design system page only: app pages have no title                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `MessageBubble` (`@/components/MessageBubble`) | one chat message: reply quote, text with embeds, time, "updated", status, reactions; padding 10×14, radius 16. In a chat 4 between messages of one author, 16 between authors; incoming messages show the name over the first of a run and the avatar by the last                                                                                                                                                                                                                                                                                                                                 |

### Feedback

| Component                                                    | Notes                                                                                                                                                                                                                                                              |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `Pill`                                                       | `tone`: `neutral` · `info` · `success` · `warning` · `danger`; `mono` for codes (HTTP method, counters); `dot` marks the one live item among quiet pills ("Current"). Every status, type or "current" label is a Pill, never a one-off badge                       |
| `Banner`                                                     | inline notice with the same tones, optional `icon` and `action`                                                                                                                                                                                                    |
| `Toast`                                                      | global, through `showToast({ type, message })` from `AppContext`; `type`: `info` · `success` · `error` · `warning`                                                                                                                                                 |
| `Tooltip`                                                    | `text`, opens on hover and on keyboard focus; long texts wrap at 420px; `disabled` keeps it closed                                                                                                                                                                 |
| `Loading`                                                    | ring loader, `size` in px                                                                                                                                                                                                                                          |
| `Skeleton`, `SkeletonLines`, `PostSkeleton`… (`Ui/Skeleton`) | placeholders; wrap in `SkeletonGate` so fast loads do not flash. Loading never dims a page or replaces it with a spinner: skeletons sit inside each block, headers and tabs stay. When data is already on screen, `useSlow(loading)` keeps it for the first 250 ms |
| `UserAvatar` (`@/components/UserBadge/UserAvatar`)           | the one round picture of a person or a group (`{ avatar, title }`); initials when there is no picture, a person icon when there is no name. Never a placeholder image                                                                                              |
| `RoleBadge` (`@/components/RoleBadge`)                       | role as a neutral `Pill` with an icon; nothing for plain users                                                                                                                                                                                                     |
| `EmptyState`                                                 | `icon`, `title`, `hint`, `action`, `size`; `fill` for a page-level empty list: it takes the free area and sits centered a quarter of the way down                                                                                                                  |

### Overlays

| Component       | Notes                                                                                                                                                                                                                             |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Popup`         | menu on the overlay surface; `body` is an array of sections, each an array of `{ title, icon, onClick, type? }`; `type: 'danger'` is red. As wide as its content, up to 320; then labels get an ellipsis, the current value first |
| `Flyout`        | hover card: `children` is the trigger, `content` the card                                                                                                                                                                         |
| `ModalWindow`   | the global modal, opened with `showModalWindow({ title, subtitle, content, footer, size })` from `AppContext` and closed with `requestCloseModal()`                                                                               |
| `Drawer`        | side panel on desktop, bottom sheet on phones; `open`, `onClose`, `title`, `footer`                                                                                                                                               |
| `ConfirmDialog` | confirmation on top of anything; `tone="danger"` (default) or `"primary"`                                                                                                                                                         |

Every modal layer (`ModalWindow`, `ConfirmDialog`, `Drawer`, Cmd+K, the media viewer, the message menu) has one backdrop, `@include modal-backdrop`: `--overlay` and an 8px blur. Menus and dropdowns have none.

Centered windows open and close along one path: `translateY(12px) scale(0.97)` ↔ none, in `--dur`. Opening moves on `--ease-panel` and fades on `--ease`. Closing, the shrink, the fade and the backdrop all run on `--ease`, so they end together. The drawer slides from its edge by the same rules.

Footers: Cancel (`ActionButton`) on the left, the action on the right.

- Modal `footer` option: the window draws its own bar and top line; put the buttons in `<div className="modal_window_body_footer_actions">`, an optional hint goes before it.
- Drawer `footer` prop: pass the buttons as they are, the drawer lays them out.
- `ModalFooter` is for a form that keeps its buttons inside `content`: it renders under the scrolling content, outside of it. Never put it into `footer`, or the window gets two lines.

## Icons

SVGs in `src/assets/svg`, imported as React components through SVGR (`import TagIcon from '@/assets/svg/tag.svg'`). They draw with `currentColor`, so they take the text color. Sizes: 14 in small buttons, 16 in buttons, rows and actions, 20 in empty states. No `clipPath` or other `id` references: SVGR gives every icon the same id, so icons break each other when one of them leaves the page.

## Writing

Sentence case everywhere: "Create post", not "Create Post". Buttons name the action ("Save", "Delete post"), not "OK". Errors say what to do ("Enter a valid email").

## Adding something new

1. Look for an existing component in `src/components/Ui` first.
2. Style it with tokens and the mixins above; give it a `.scss` next to the component, with BEM-ish `block_element` class names.
3. Add a demo to `/design-system` and a row to this file.

## Exceptions

These are drawn by hand on purpose; everything else uses the kit.

| Where                             | Why                                                             |
| --------------------------------- | --------------------------------------------------------------- |
| Swagger at /api-docs              | third-party UI, themed only through --swagger-*                 |
| ThemePicker previews              | miniatures of the app in each theme, not real controls          |
| MediaViewer and post media arrows | sit on photos and video, so they need their own contrast        |
| Google sign-in button             | its look is set by Google's brand rules                         |
| 404 code                          | the only --text-display text                                    |
| Dashboard charts, LogTiming       | data visualisation, not interface controls                      |
| Chat bubbles and composer         | the message layout has its own rules; they still use the tokens |
| `OtpInput` cells, 44 high         | one 20px digit per cell needs more room than a line of text     |
| Auth illustrations                | artwork                                                         |
| Color swatches on /design-system  | they show the raw values                                        |
