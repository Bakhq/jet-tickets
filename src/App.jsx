import {miniLang} from './lib/mini.js'
import MiniControls from './components/MiniControls.jsx'
import {useLanguage} from './lib/language.js'
import {CITY_PAGES} from './lib/discovery.js'
import { Fragment, useLayoutEffect, lazy, Suspense } from 'react'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import {routeSeo} from './lib/seo.js'
import Home from './pages/Home.jsx'
const Community=lazy(()=>import('./pages/Community.jsx'))
const Favorites=lazy(()=>import('./pages/Favorites.jsx'))
const ConcertTransfer=lazy(()=>import('./components/ConcertTransfer.jsx'))
const PlatformAdmin=lazy(()=>import('./pages/PlatformAdmin.jsx'))
const Install=lazy(()=>import('./pages/Install.jsx'))
const VenueDesk=lazy(()=>import('./components/CommunityTools.jsx'))
const Venues=lazy(()=>import('./pages/Venues.jsx'))
const Calendar = lazy(()=>import('./pages/Calendar.jsx'))
const Why = lazy(()=>import('./pages/Why.jsx'))
const Studio = lazy(()=>import('./pages/Studio.jsx'))
const Artists = lazy(()=>import('./pages/Artists.jsx'))
const CultureAdmin = lazy(()=>import('./pages/CultureAdmin.jsx'))
const OrganizerReview = lazy(()=>import('./pages/OrganizerReview.jsx'))
const PublicOrganizer=lazy(()=>import('./pages/PublicOrganizer.jsx'))
const OrganizerProfile=lazy(()=>import('./pages/OrganizerProfile.jsx'))
const Catalog=lazy(()=>import('./pages/Catalog.jsx'))
const EventDetail=lazy(()=>import('./pages/EventDetail.jsx'))
import Header from './components/Header.jsx'
import { Footer } from './components/Footer.jsx'
const AdminMfaGate=lazy(()=>import('./components/AdminMfaGate.jsx'))
const Archive=lazy(()=>import('./pages/Archive.jsx'))
const Help=lazy(()=>import('./pages/Help.jsx'))
const TransferLab=lazy(()=>import('./pages/TransferLab.jsx'))
const Account=lazy(()=>import('./pages/Account.jsx'))
const OrganizerAnalytics=lazy(()=>import('./pages/OrganizerAnalytics.jsx'))
const Organizer=lazy(()=>import('./pages/Organizer.jsx'))
const EventCreate=lazy(()=>import('./pages/EventCreate.jsx'))
const Auth=lazy(()=>import('./pages/Auth.jsx'))
const ResetPassword=lazy(()=>import('./pages/ResetPassword.jsx'))
const About=lazy(()=>import('./pages/About.jsx'))
const Careers=lazy(()=>import('./pages/Careers.jsx'))
const Contacts=lazy(()=>import('./pages/Contacts.jsx'))
const Organizers=lazy(()=>import('./pages/Organizers.jsx'))
const Pricing=lazy(()=>import('./pages/Pricing.jsx'))
const Refund=lazy(()=>import('./pages/Refund.jsx'))
const Terms=lazy(()=>import('./pages/Terms.jsx'))
const Privacy=lazy(()=>import('./pages/Privacy.jsx'))
const DeleteAccount=lazy(()=>import("./pages/DeleteAccount.jsx"))
const NotFound=lazy(()=>import('./pages/NotFound.jsx'))
import { useAuth } from './context/AuthContext.jsx'

function ScrollToTop() {
  const { pathname, state, key } = useLocation()
  const {lang}=useLanguage()
  useLayoutEffect(()=>{
    if(!/^\/(events|artists|organizers)\//.test(pathname))routeSeo(pathname,lang)
  },[pathname,lang])
  // Footer links can change only the query or point to the current page.
  const footerVisit = state?.fromFooter ? key : null
  useLayoutEffect(() => {
    if(/^\/(events|artists|organizers)\//.test(pathname))routeSeo(pathname)
    window.scrollTo(0, 0)
  }, [pathname])
  useLayoutEffect(() => {
    if (footerVisit) {
      const heading = document.querySelector('h1')
      if (heading) {
        if (!heading.hasAttribute('tabindex')) heading.tabIndex = -1
        heading.focus({preventScroll:true})
      }
      window.scrollTo(0, 0)
    }
  }, [footerVisit])
  return null
}

// Temporary maintenance gate while the project database and payment rules are audited.
function CheckoutMaintenance() {
  return <div className="min-h-screen flex flex-col"><Header/><main className="flex-1 w-full max-w-[780px] mx-auto px-6 py-20 text-center"><div className="bg-white border border-border rounded-2xl p-8 sm:p-12"><h1 className="text-3xl sm:text-4xl font-bold text-ink-2 mb-4">Оформление временно недоступно</h1><p className="text-muted leading-relaxed mb-6">Мы проверяем работу системы бронирования и оплаты. Новые заказы пока не принимаются. Если вы уже оформили заказ, проверьте его статус в личном кабинете.</p><div className="flex flex-col sm:flex-row justify-center gap-3"><Link className="bg-teal text-ink font-semibold px-5 py-3 rounded-xl" to="/catalog">Смотреть афишу</Link><Link className="border border-border-2 font-semibold px-5 py-3 rounded-xl" to="/account?section=tickets">Личный кабинет</Link></div></div></main><Footer/></div>
}

function FullPageLoading() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-cream">
      <div className="text-sm text-muted">Загрузка… <a className="underline" href="/lite/">Открыть лёгкую афишу</a></div>
    </div>
  )
}

// Any signed-in account can view its own tickets/profile.
function RequireAuth({ children }) {
  const { session, loading } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageLoading />
  if (!session || session.user?.is_anonymous) return <Navigate to="/auth" replace state={{ from: location }} />
  return <Fragment key={session.user.id}>{children}</Fragment>
}

function ProfileRetry(){
  const {reloadProfile}=useAuth()
  const {t,lang}=useLanguage()
  return <main className="p-6 text-center">
    <p role="alert">{lang==='tg'?'Профил бор нашуд.':'Не удалось загрузить профиль.'}</p>
    <button className="primary-action m-3" onClick={reloadProfile}>{t('Повторить попытку')}</button>
    <Link className="underline" to="/">{t('Главная')}</Link>
  </main>
}

// The organizer dashboard additionally requires the profile's role to be
// 'organizer' — set at signup (see Auth.jsx) and enforced server-side by
// the events/ticket_tiers RLS policies in supabase/schema.sql either way.
function RequireOrganizer({ children }) {
  const { session, profile, loading, profileLoading, profileError } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageLoading />
  if (!session || session.user?.is_anonymous) return <Navigate to="/auth" replace state={{ from: location }} />
  if (profileLoading) return <FullPageLoading />
  if (profileError) return <ProfileRetry />
  if (!profile || profile.role !== 'organizer' || session.user?.is_anonymous) return <Navigate to="/" replace />
  return <Fragment key={session.user.id}>{children}</Fragment>
}

// /admin is gated on profiles.is_admin, not the organizer role — it's the
// site admin (Bakh) confirming SBP/bank-transfer payments, not an organizer
// managing their own events. Enforced again server-side by the
// list_pending_orders_admin / confirm_manual_payment RPCs either way.
function RequireAdmin({ children }) {
  const { session, profile, isAdmin, loading, profileLoading, profileError } = useAuth()
  const location = useLocation()
  if (loading) return <FullPageLoading />
  if (!session || session.user?.is_anonymous) return <Navigate to="/auth" replace state={{ from: location }} />
  if (profileLoading) return <FullPageLoading />
  if (profileError) return <ProfileRetry />
  if (!profile || !isAdmin || session.user?.is_anonymous) return <Navigate to="/" replace />
  return <AdminMfaGate key={session.user.id} session={session}>{children}</AdminMfaGate>
}

export default function App() {
  return (
    <>
      {miniLang&&<MiniControls/>}
      <Suspense fallback={<FullPageLoading/>}>
      <ScrollToTop />
      <Routes>
        <Route path="/account/transfer-test" element={<RequireAuth><TransferLab/></RequireAuth>}/>
        <Route path="/" element={<Home />} />
        {CITY_PAGES.map(region=><Route key={region.path} path={region.path} element={<Catalog region={region}/>}/>)}
        <Route path="/catalog" element={<Catalog />} />
        <Route path="/install" element={<Install/>}/>
        <Route path="/venue-desk" element={<VenueDesk/>}/>
        <Route path="/venues"  element={<Venues/>}/>
        <Route path="/calendar" element={<Calendar/>}/>
        <Route path="/archive" element={<Archive/>}/>
        <Route path="/why" element={<Why/>}/>
        <Route path="/artist-studio" element={<Studio/>}/>
        <Route path="/artists"  element={<Artists/>}/>
        <Route path="/artists/:slug" element={<Artists/>}/>
        <Route path="/organizer/analytics" element={<RequireOrganizer><OrganizerAnalytics/></RequireOrganizer>}/>
        <Route path="/organizer/review" element={<RequireOrganizer><OrganizerReview/></RequireOrganizer>}/>
        <Route path="/account/concert-ticket" element={<RequireAuth><ConcertTransfer/></RequireAuth>}/>
        <Route path="/account/owner-ticket" element={<Navigate replace to="/account/concert-ticket"/>}/>
        <Route path="/admin/moderation" element={<RequireAdmin><CultureAdmin/></RequireAdmin>}/>
        <Route path="/community" element={<Community/>}/>
        <Route path="/favorites" element={<Favorites/>}/>
        <Route path="/organizers" element={<Organizers/>}/>
        <Route path="/organizers/:id" element={<PublicOrganizer/>}/>
        <Route path="/organizer/profile" element={<RequireOrganizer><OrganizerProfile/></RequireOrganizer>}/>
        <Route path="/events/:id" element={<EventDetail />} />
        <Route path="/checkout" element={<CheckoutMaintenance />} />
        <Route path="/checkout/confirmation" element={<CheckoutMaintenance />} />
        <Route
          path="/account"
          element={
            <RequireAuth>
              <Account />
            </RequireAuth>
          }
        />
        <Route
          path="/organizer"
          element={
            <RequireOrganizer>
              <Organizer />
            </RequireOrganizer>
          }
        />
        <Route
          path="/organizer/events/new"
          element={
            <RequireOrganizer>
              <EventCreate />
            </RequireOrganizer>
          }
        />
        <Route
          path="/organizer/events/:id/edit"
          element={
            <RequireOrganizer>
              <EventCreate />
            </RequireOrganizer>
          }
        />
        <Route
          path="/organizer/scan"
          element={
            <Navigate to="/account?section=team" replace />
          }
        />
        <Route
          path="/admin"
          element={
            <RequireAdmin>
              <PlatformAdmin />
            </RequireAdmin>
          }
        />
        <Route path="/auth" element={<Auth />} />
        <Route path="/auth/reset" element={<ResetPassword />} />
        <Route path="/about" element={<About />} />
        <Route path="/careers" element={<Careers />} />
        <Route path="/help" element={<Help/>}/>
        <Route path="/contacts" element={<Contacts />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/refund" element={<Refund />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/delete-account" element={<DeleteAccount />} />
        <Route path="*" element={<NotFound />} />
      </Routes></Suspense>
    </>
  )
}
