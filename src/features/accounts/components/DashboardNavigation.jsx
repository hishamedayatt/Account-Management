import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpLeft,
  ChevronLeft,
  Globe,
  House,
  LayoutGrid,
  LogOut,
  ShoppingCart,
  TrendingUp,
} from 'lucide-react';
import { canAccessModule, homePathForRole } from '@/lib/auth/rbac';
import { bucketOf, compact, isFinancing, loadPref, num, savePref } from '../model';
import { useLang, useT } from '../translations';
import { dashboardLabels } from '../dashboardLabels';
import { Icon } from './Icon';
import { N } from './controls';

const budgetUrl = 'https://claude.ai/artifact/JqcdQeWDPM2BhNuANTpFgH';
const sections = [
  ['overview', 'tabOverview', 'LayoutDashboard', 1],
  ['cash', 'tabCash', 'Wallet', 2],
  ['maturities', 'tabMat', 'CalendarClock', 3],
  ['guarantees', 'tabGuar', 'ShieldCheck', 4],
  ['invoices', 'tabInv', 'FileSpreadsheet', 2],
  ['projects', 'tabProj', 'FolderKanban', 3],
  ['reports', 'tabReports', 'ClipboardList', 4],
];

export function currentSection() {
  const hash = location.hash.slice(1);
  return hash === 'facilities' || sections.some(([id]) => id === hash) ? hash : 'home';
}

export function DashboardNavigation({ tab, go, user, toggleLang, theme, toggleTheme }) {
  const lang = useLang();
  const f = useT();
  const labels = dashboardLabels[lang];
  const home = tab === 'home';
  const active = tab === 'facilities' ? 'guarantees' : tab;
  const title = home ? labels.homeTitle : f(sections.find(([id]) => id === active)[1]);
  const [open, setOpen] = useState(false);
  const segment = useRef(null);
  const floating = useRef(null);
  const themeLabel = f(theme === 'dark' ? 'themeLight' : 'themeDark');
  const procurement = lang === 'ar' ? 'المشتريات' : 'Procurement';
  const logout = lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out';

  useEffect(() => {
    setOpen(false);
    const bar = segment.current;
    const item = bar.querySelector('[aria-current="page"]');
    if (item) bar.scrollLeft = item.offsetLeft - (bar.clientWidth - item.offsetWidth) / 2;
  }, [tab, lang]);

  useEffect(() => {
    if (!open) return;
    function outside(event) {
      if (!floating.current?.contains(event.target)) setOpen(false);
    }
    function escape(event) {
      if (event.key === 'Escape') {
        setOpen(false);
        floating.current?.querySelector('button')?.focus();
      }
    }
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  function link(id, children, className) {
    return (
      <a
        key={id}
        href={'#' + id}
        className={className}
        aria-current={active === id ? 'page' : undefined}
        onClick={(event) => {
          if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          setOpen(false);
          go(id);
        }}
      >
        {children}
      </a>
    );
  }

  return (
    <>
      {!home && (
        <header className="wl-logo wsh-noprint">
          <div className="wl-in">
            <img src="/brand/washnah-logo.png" alt={labels.company} width="1600" height="178" />
          </div>
        </header>
      )}
      <nav className="wl-nav wsh-noprint" aria-label={labels.sections}>
        <div className="wl-in">
          <img className="wl-mark" src="/brand/washnah-mark.png" alt="" />
          <span className="wl-name">
            <b>{labels.navName}</b>
            <small>{labels.company}</small>
          </span>
          <div className="wl-seg relative" ref={segment}>
            {link(
              'home',
              <>
                <House size={20} />
                {labels.home}
              </>,
            )}
            {sections.map(([id, key]) => link(id, labels['n_' + id] || f(key)))}
          </div>
          <div className="wl-ext">
            <a href={budgetUrl} referrerPolicy="no-referrer">
              <TrendingUp size={17} />
              {labels.budget}
              <ArrowUpLeft size={14} className="wl-out" />
            </a>
            {user && homePathForRole(user.role) === '/' && (
              <Link href="/" className="wl-module" aria-label={labels.portal} title={labels.portal}>
                <LayoutGrid size={17} />
                <span>{labels.portal}</span>
              </Link>
            )}
            {user && canAccessModule(user.role, 'procurement') && (
              <Link href="/procurement" className="wl-module" aria-label={procurement} title={procurement}>
                <ShoppingCart size={17} />
                <span>{procurement}</span>
              </Link>
            )}
            <button type="button" className="wl-lang" onClick={toggleLang}>
              <Globe size={17} />
              {f('langSwitch')}
            </button>
            <button
              type="button"
              className="wl-tool"
              title={themeLabel}
              aria-label={themeLabel}
              onClick={toggleTheme}
            >
              <Icon name={theme === 'dark' ? 'Sun' : 'Moon'} />
            </button>
            <button
              type="button"
              className="wl-tool"
              title={logout}
              aria-label={logout}
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.location.href = '/login';
              }}
            >
              <LogOut size={18} />
            </button>
          </div>
        </div>
      </nav>
      <header className="wl-band wsh-noprint">
        <div className="wl-in">
          {!home && <small>{labels.home + ' ‹ ' + title}</small>}
          <h1>{title}</h1>
          <p>{home ? labels.homeLead : labels['d_' + active]}</p>
          {!home &&
            link(
              'home',
              <>
                <ChevronLeft aria-hidden="true" />
                {labels.backMain}
              </>,
              'wl-back',
            )}
        </div>
      </header>
      {!home && (
        <nav ref={floating} className="wl-float wsh-noprint" aria-label={labels.sections}>
          {open && (
            <div className="wl-menu">
              {link('home', labels.home)}
              {sections.map(([id, key]) => link(id, f(key)))}
            </div>
          )}
          <div className="wl-row">
            <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
              <LayoutGrid />
              {labels.sections}
            </button>
            {link(
              'home',
              <>
                <img src="/brand/washnah-mark.png" alt="" />
                <House />
                {labels.home}
              </>,
              'wl-h',
            )}
          </div>
        </nav>
      )}
    </>
  );
}

export function DashboardHome({ summary, store, go }) {
  const lang = useLang();
  const f = useT();
  const labels = dashboardLabels[lang];
  const { accounts, guarantees, invoices, projects } = store;
  const unpaid = invoices.filter((invoice) => bucketOf(invoice) !== 'collected');
  const amount = (value) => <N v={compact(value, lang)} />;
  const stats = {
    overview: [
      [amount(summary.net), labels.sNet],
      [summary.cov === null ? '—' : summary.cov.toFixed(0) + '%', labels.sCov],
    ],
    cash: [
      [accounts.length, labels.sAcc],
      [amount(summary.debt), labels.sDebt],
    ],
    maturities: [
      [summary.d15.length, labels.s15, summary.d15.length > 0],
      [summary.openN, labels.sOpen],
    ],
    guarantees: [
      [guarantees.filter((g) => !isFinancing(g.type)).length, labels.sGuar],
      [summary.g15.length, labels.sG15, summary.g15.length > 0],
    ],
    invoices: [
      [unpaid.length, labels.sInv],
      [amount(unpaid.reduce((total, row) => total + num(row.amount), 0)), labels.sInvT],
    ],
    projects: [[projects.length, labels.sPrj]],
    reports: [
      [10, labels.sRep],
      [1, labels.sDash],
    ],
    budget: [
      [3, labels.sScen],
      [10, labels.sDept],
    ],
  };
  return (
    <section className="wl-grid" aria-label={labels.sections}>
      {[...sections, ['budget', null, 'TrendingUp', 2]].map(([id, key, icon, color]) => {
        const title = key ? f(key) : labels.budget;
        return (
          <article key={id} className="wl-plate" style={{ '--c': 'var(--wl-c' + color + ')' }}>
            <div className="wl-ico">
              <Icon name={icon} size={44} strokeWidth={1.8} />
            </div>
            <h2>{title}</h2>
            <p>{labels['d_' + id]}</p>
            <div className="wl-stats">
              {stats[id].map(([value, label, urgent]) => (
                <div key={label} className={urgent ? 'wl-stat wl-hot' : 'wl-stat'}>
                  <b className="wl-num">{value}</b>
                  <span>{label}</span>
                </div>
              ))}
            </div>
            <a
              className="wl-go"
              href={id === 'budget' ? budgetUrl : '#' + id}
              referrerPolicy="no-referrer"
              onClick={(event) => {
                if (
                  id === 'budget' ||
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                go(id);
              }}
            >
              <span>
                {labels.open} · {title}
              </span>
              <ChevronLeft className="wl-flip" />
            </a>
          </article>
        );
      })}
    </section>
  );
}

export function SectionLinks() {
  const lang = useLang();
  const ref = useRef(null);
  const [items, setItems] = useState([]);
  useEffect(() => {
    const nav = ref.current;
    const page = nav.parentElement;
    function scan() {
      const headings = Array.from(page.querySelectorAll('h2')).filter(
        (el) => el.offsetParent && !el.closest('[role="dialog"], .fixed') && el.textContent.trim(),
      );
      setItems(headings.map((el) => ({ el, title: el.textContent.trim().slice(0, 48) })));
    }
    scan();
    const observer = new MutationObserver((changes) => {
      if (
        changes.some(
          ({ target }) =>
            !nav.contains(target) &&
            (target.closest?.('h2') || target.parentElement?.closest('h2')),
        ) ||
        changes.some(({ addedNodes, removedNodes }) =>
          [...addedNodes, ...removedNodes].some(
            (node) => node.matches?.('h2') || node.querySelector?.('h2'),
          ),
        )
      )
        scan();
    });
    observer.observe(page, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [lang]);
  const label = lang === 'ar' ? 'في هذه الصفحة' : 'On this page';
  return (
    <nav ref={ref} className="wl-jump wsh-noprint" aria-label={label} hidden={items.length < 2}>
      <span className="wl-jump-l">{label}</span>
      {items.map(({ el, title }, index) => (
        <button
          type="button"
          key={index}
          onClick={() => el.scrollIntoView({ behavior: 'smooth', block: 'start' })}
        >
          {title}
        </button>
      ))}
    </nav>
  );
}

export function DashboardBlock({ id, title, subtitle, children }) {
  return (
    <section id={id} className="wl-blk">
      {title && (
        <div className="wl-blk-h">
          <h2 className="font-display">{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      )}
      {children}
    </section>
  );
}

export function MaturitiesBoard({ children }) {
  const en = useLang() === 'en';
  const [open, setOpen] = useState(() => loadPref('wsh_mat_open', '0') === '1');
  function toggle() {
    savePref('wsh_mat_open', open ? '0' : '1');
    setOpen(!open);
  }
  return (
    <DashboardBlock id="b-mat">
      <div
        className={
          open
            ? 'flex justify-end'
            : 'bg-surface border border-line rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3'
        }
      >
        {!open && (
          <div>
            <h2 className="font-display font-semibold">
              {en ? 'Maturities board by bank' : 'لوحة الاستحقاقات حسب البنك'}
            </h2>
            <div className="text-xs text-muted">
              {en
                ? 'Financing and guarantee expiries grouped by bank — open when needed'
                : 'التمويلات وانتهاء الضمانات مجمعة لكل بنك — افتحها عند الحاجة'}
            </div>
          </div>
        )}
        <button type="button" className="cd-chip" aria-expanded={open} onClick={toggle}>
          <Icon name={open ? 'ChevronUp' : 'Landmark'} size={15} />
          {open ? (en ? 'Hide' : 'إخفاء') : en ? 'Show' : 'عرض'}
        </button>
      </div>
      {open && children}
    </DashboardBlock>
  );
}
