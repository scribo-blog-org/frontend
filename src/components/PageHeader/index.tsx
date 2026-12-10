import './PageHeader.scss';

/**
 * Page intro. Section titles that only repeat the sidebar item (Search,
 * Settings, Notifications) are not shown; pass a `title` only when the page
 * needs one (e.g. a form), otherwise just a `description`.
 */
const PageHeader = ({ title, description, actions, className = '' }: any) => (
    <header
        className={`page_header${title ? '' : ' page_header_untitled'} ${className}`}
    >
        <div className="page_header_copy">
            {title ? <h1 className="page_header_title">{title}</h1> : null}
            {description ? (
                <p className="page_header_description">{description}</p>
            ) : null}
        </div>
        {actions ? <div className="page_header_actions">{actions}</div> : null}
    </header>
);

export default PageHeader;
