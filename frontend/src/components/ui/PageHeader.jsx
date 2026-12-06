export default function PageHeader({ title, subtitle, action = null }) {
    return (
        <div className="page-header">
            <div>
                <h1 className="page-header-title">{title}</h1>
                {subtitle && <p className="page-header-sub">{subtitle}</p>}
            </div>
            {action && <div>{action}</div>}
        </div>
    );
}
