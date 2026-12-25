import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Search, Moon, Sun, ChevronLeft, BookOpen, Scale, Shield, Calendar, FileWarning, Trophy, Stethoscope, FileText, Banknote, Wallet, BarChart3, Briefcase, Gavel, Package, ArrowLeftRight, KeyRound, UserCog, Shirt, Bus, Landmark, CalendarX2, LogOut, MessageSquare, ClipboardList, PieChart, Target, Award,
} from 'lucide-react';
import '../../Screen/Personal/Personal.css';
import { useAuth } from '../../../core/context/AuthContext';
import { Approutes } from '../../../core/constant/routes';
import type { useSaidparController } from '../../Screen/Saidpar/SaidparController';
import { MobileAppBar } from '../widgets/MobileAppBar';
import './MobileMore.css';
import { StateIcon } from '../../widget/StateIcon';
import { RegulationsViewer } from '../../widget/RegulationsViewer';

interface MobileMoreProps {
  controller: ReturnType<typeof useSaidparController>;
}

interface PageLink {
  name: string;
  label: string;
  route: string;
}

type IconType = React.ComponentType<{ size?: number }>;

// Pages already in the bottom nav are not repeated here
const IN_BOTTOM_NAV = new Set<string>(['/', Approutes.Members, Approutes.Finance]);
const IN_PERSONAL_NAV = new Set<string>(['/', Approutes.MyTrainingSessions, Approutes.MyMatches, Approutes.MyAbsences]);


/**
 * The title over the sidebar's pages, by what they are (a dropdown: all its pages; one not here keeps its own name):
 * pages next to each other with the same title are one group, so each title says what all its pages are
 */
const PAGE_GROUP: Record<string, string> = {
  Roles: 'الإدارة العامة',
  Goals: 'الإدارة العامة',
  Tasks: 'الإدارة العامة',
  Members: 'الإدارة العامة',
  Teams: 'الإدارة العامة',
  MeetingsGroup: 'الإدارة العامة',
  AbsencesGroup: 'الإدارة العامة',
  DisciplinaryGroup: 'الإدارة العامة',
  Honors: 'الإدارة العامة',
  MedicalGroup: 'النشاط الرياضي',
  EquipmentGroup: 'النشاط الرياضي',
  TrainingSessions: 'النشاط الرياضي',
  Travels: 'النشاط الرياضي',
  Matches: 'النشاط الرياضي',
  Clubs: 'النشاط الرياضي',
  Finance: 'المالية',
  Contracts: 'المالية',
  Payments: 'المالية',
  Funds: 'المالية',
  Debts: 'المالية',
  Reports: 'المالية',
  Feedback: 'آراء واقتراحات',
};

// Icon and colour of each page tile
const PAGE_STYLE: Record<string, { icon: IconType; color: string }> = {
  Teams: { icon: Shirt, color: '#22c55e' },
  Matches: { icon: Trophy, color: '#f97316' },
  Travels: { icon: Bus, color: '#0ea5e9' },
  TrainingSessions: { icon: Calendar, color: '#0ea5e9' },
  AbsenceRequests: { icon: FileWarning, color: '#f59e0b' },
  MedicalRecords: { icon: Stethoscope, color: '#ef4444' },
  Disciplinary: { icon: Scale, color: '#8b5cf6' },
  Clubs: { icon: Shield, color: '#14b8a6' },
  Contracts: { icon: FileText, color: '#3b82f6' },
  Payments: { icon: Banknote, color: '#10b981' },
  Funds: { icon: Wallet, color: '#f97316' },
  Debts: { icon: Landmark, color: '#ef4444' },
  Reports: { icon: BarChart3, color: '#6366f1' },
  MyTrainingSessions: { icon: Calendar, color: '#0ea5e9' },
  MyMatches: { icon: Trophy, color: '#f97316' },
  MyAbsences: { icon: CalendarX2, color: '#ef4444' },
  // «غياباتي» in the management space
  MyAbsencesPage: { icon: CalendarX2, color: '#ef4444' },
  MyMeetings: { icon: Briefcase, color: '#0ea5e9' },
  MyTravels: { icon: Bus, color: '#0ea5e9' },
  MyMedical: { icon: Stethoscope, color: '#ef4444' },
  MyDisciplinary: { icon: Scale, color: '#8b5cf6' },
  // «إجراءاتي» and «تقاريري الطبية» in the management space
  MyMedicalPage: { icon: Stethoscope, color: '#ef4444' },
  MyDisciplinaryPage: { icon: Scale, color: '#8b5cf6' },
  MyFeedback: { icon: MessageSquare, color: '#14b8a6' },
  MyTasks: { icon: ClipboardList, color: '#f97316' },
  Finance: { icon: PieChart, color: '#10b981' },
  Tasks: { icon: ClipboardList, color: '#f97316' },
  Feedback: { icon: MessageSquare, color: '#14b8a6' },
  Goals: { icon: Target, color: '#8b5cf6' },
  Honors: { icon: Award, color: '#f59e0b' },
  Meetings: { icon: Briefcase, color: '#0ea5e9' },
  Decisions: { icon: Gavel, color: '#8b5cf6' },
  Equipment: { icon: Package, color: '#f59e0b' },
  EquipmentOperations: { icon: ArrowLeftRight, color: '#14b8a6' },
  Users: { icon: UserCog, color: '#3b82f6' },
  Roles: { icon: KeyRound, color: '#ef4444' },
};

const readRoleName = (fallback: string) => {
  try {
    return JSON.parse(localStorage.getItem('role') || '')?.name || fallback;
  } catch {
    return fallback;
  }
};

// Phone "More" page: account card with the theme switch, then every other page the user can open
export const MobileMore: React.FC<MobileMoreProps> = ({ controller }) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [confirmLogout, setConfirmLogout] = useState(false);
  // The club's internal regulations, opened from the account's buttons
  const [regulations, setRegulations] = useState(false);

  const personal = controller.space === 'personal';
  const inNav = personal ? IN_PERSONAL_NAV : IN_BOTTOM_NAV;
  const q = query.trim();
  // A page shown here: not in the bottom bar (it stays there only), and matching the search
  const shown = (page: PageLink) => !inNav.has(page.route) && (!q || page.label.includes(q));

  // The sidebar's pages (and permissions), in its order, under what they are (PAGE_GROUP)
  const grouped: { title: string; pages: PageLink[] }[] = [];
  const add = (title: string, page: PageLink) => {
    const last = grouped[grouped.length - 1];
    if (last && last.title === title) last.pages.push(page); else grouped.push({ title, pages: [page] });
  };
  controller.menuSections.flatMap(section => section.items).forEach(item => {
    if (item.subItems?.length) {
      const title = personal ? '' : PAGE_GROUP[item.name] || t(item.label, item.label);
      item.subItems.forEach(sub => {
        const page = { name: sub.name, label: t(sub.label, sub.label), route: sub.route };
        if (shown(page)) add(title, page);
      });
    } else if (item.route) {
      const page = { name: item.name, label: t(item.label, item.label), route: item.route };
      // The personal space's pages: one list, no title
      if (shown(page)) add(personal ? '' : PAGE_GROUP[item.name] || 'صفحات أخرى', page);
    }
  });

  const name = user?.name || t('topbar.user_name', 'المستخدم');

  return (
    <div className="mo-page">
      <MobileAppBar title="المزيد" />

      {/* Account */}
      {/* Who I am on top, then the account's buttons (icons) in a row of their own: they never squeeze the name */}
      <section className="mo-account">
        <div className="mo-account-who">
          <span className="mo-avatar">{name.charAt(0).toUpperCase()}</span>
          <div className="mo-account-text">
            <strong>{name}</strong>
            <span>{readRoleName(user?.roleId === '1' ? 'مدير النظام' : 'مستخدم')}</span>
          </div>
        </div>
        <div className="mo-account-actions">
          <button type="button" onClick={() => setRegulations(true)} aria-label="النظام الداخلي" title="النظام الداخلي">
            <BookOpen size={20} />
          </button>
          <button type="button" onClick={controller.toggleTheme} aria-label="تبديل الوضع" title="تبديل الوضع">
            {controller.isDarkMode ? <Sun size={20} /> : <Moon size={20} />}
          </button>
          <button type="button" className="signout" onClick={() => setConfirmLogout(true)} aria-label="تسجيل الخروج" title="تسجيل الخروج">
            <LogOut size={20} />
          </button>
        </div>
      </section>

      <label className="mo-search">
        <Search size={17} />
        <input type="search" placeholder="ابحث عن صفحة..." value={query} onChange={e => setQuery(e.target.value)} />
      </label>

      {grouped.length === 0 ? (
        <StateIcon />
      ) : grouped.map(group => (
        <section key={`${group.title}-${group.pages[0].route}`} className="mo-group">
          {group.title && <h2>{group.title}</h2>}
          {/* Personal space: one page per row */}
          <div className={`mo-grid ${personal ? 'rows' : ''}`}>
            {group.pages.map(page => {
              const style = PAGE_STYLE[page.name] || { icon: ChevronLeft, color: '#64748b' };
              const Icon = style.icon;
              return (
                <button
                  key={page.route}
                  type="button"
                  className="mo-tile"
                  style={{ '--mo-color': style.color } as React.CSSProperties}
                  onClick={() => controller.handleItemClick(page.name, page.route)}
                >
                  <span className="mo-tile-icon"><Icon size={22} /></span>
                  <span className="mo-tile-label">{page.label}</span>
                  {personal && <ChevronLeft size={18} className="mo-tile-go" />}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      {regulations && <RegulationsViewer onClose={() => setRegulations(false)} />}

      {/* Log out: asked first */}
      {confirmLogout && (
        <div className="mo-dialog-backdrop" onClick={() => setConfirmLogout(false)}>
          <div className="mo-dialog" role="alertdialog" aria-modal="true" aria-labelledby="mo-logout-title" onClick={e => e.stopPropagation()}>
            <span className="mo-dialog-icon"><LogOut size={26} /></span>
            <h3 id="mo-logout-title">تسجيل الخروج</h3>
            <p>هل أنت متأكد من تسجيل الخروج من حسابك؟</p>
            <div className="mo-dialog-actions">
              <button type="button" className="mo-dialog-confirm" onClick={controller.handleLogout}>تسجيل الخروج</button>
              <button type="button" className="mo-dialog-cancel" onClick={() => setConfirmLogout(false)} autoFocus>إلغاء</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
