import { NavLink } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';

const TABS = [
  { label: 'Profile', to: ROUTES.SETTINGS, end: true },
  { label: 'Security', to: ROUTES.SETTINGS_SECURITY },
  { label: 'Tags', to: ROUTES.SETTINGS_TAGS },
  { label: 'Categories', to: ROUTES.SETTINGS_CATEGORIES },
  { label: 'AI', to: ROUTES.SETTINGS_AI },
  { label: 'Data', to: ROUTES.SETTINGS_DATA },
];

export default function SettingsTabs() {
  return (
    <div className="flex gap-1 border-b border-border-subtle">
      {TABS.map((tab) => (
        <NavLink
          key={tab.to}
          to={tab.to}
          end={tab.end}
          className={({ isActive }) =>
            `border-b-2 px-3 py-2.5 text-sm font-medium transition-colors duration-fast ${
              isActive ? 'border-accent text-accent' : 'border-transparent text-text-secondary hover:text-text-primary'
            }`
          }
        >
          {tab.label}
        </NavLink>
      ))}
    </div>
  );
}
