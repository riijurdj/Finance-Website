import { lazy, Suspense } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import MobileTopBar from './MobileTopBar';
import MobileTabBar from './MobileTabBar';
import ChatWidget from '../chat/ChatWidget';

// Lazy so Three.js/r3f (~237KB gzipped) is only ever fetched for a session
// that actually visits a themed page — AppLayout itself wraps EVERY
// authenticated route (including the ~22 untouched ones), so an eager
// import here would regress the "paid once, only for themed pages" cost
// isolation the Landing-only rollout established.
const LandingScene = lazy(() => import('../three/LandingScene'));

// Pages that opted into the "Landing style (full 3D)" blue-glass theme.
// Exact-match (not prefix) so /expenses/budgets (Budgets.jsx, out of scope)
// doesn't accidentally inherit it via a startsWith('/expenses') check.
const THEMED_PATHS = ['/dashboard', '/portfolio', '/expenses', '/accounts', '/goals', '/ai-advisor', '/inbox', '/rules', '/recurring', '/subscriptions', '/trading', '/trading/watchlist', '/ipo-tracker', '/expenses/budgets', '/admin'];

function isThemedRoute(pathname) {
  // '/portfolio/:stockId' is the only route nested under '/portfolio/' — a
  // prefix check is safe here (unlike '/expenses', which also has the
  // out-of-scope '/expenses/budgets' sibling, so that one stays in the
  // exact-match list above instead).
  return THEMED_PATHS.includes(pathname) || pathname.startsWith('/settings') || pathname.startsWith('/portfolio/');
}

// The theme scope + WebGL scene are mounted ONCE here, not per-page — each
// themed page previously mounted its own <LandingScene>, which meant every
// in-app navigation between them tore down one WebGL context and spun up
// another. Chrome/Firefox cap concurrent WebGL contexts per tab; repeated
// navigation exhausted that cap, threw "WebGLRenderer: Context Lost", and
// broke the render tree badly enough that Sidebar nav clicks stopped
// working entirely (found live testing this session). Hoisting the scene
// here means it mounts once on entering the themed zone and unmounts once
// on leaving it — navigating within the zone (Dashboard -> Portfolio ->
// Expenses -> Settings) no longer touches the canvas at all. This also
// means the Sidebar itself now sits inside the `.theme-blue-glass` scope
// and re-themes for free via the same CSS-custom-property cascade every
// other component already relies on — no separate Sidebar edit needed.
export default function AppLayout() {
  const location = useLocation();
  const themed = isThemedRoute(location.pathname);

  return (
    <div className={`relative flex min-h-screen bg-bg-base ${themed ? 'theme-blue-glass' : ''}`}>
      {themed && (
        <Suspense fallback={null}>
          <LandingScene mode="fixed" density="reduced" />
        </Suspense>
      )}
      <div className="relative z-10 flex min-h-screen w-full">
        <Sidebar />
        <div className="flex min-w-0 flex-1 flex-col">
          <MobileTopBar />
          <main className="flex-1 p-4 pb-20 md:p-8 md:pb-8">
            <Outlet />
          </main>
          <MobileTabBar />
        </div>
      </div>
      <ChatWidget />
    </div>
  );
}
