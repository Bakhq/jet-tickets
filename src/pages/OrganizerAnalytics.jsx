import {LoyaltySettings} from '../components/Loyalty.jsx'
import VisitorCRM from '../components/VisitorCRM.jsx'
import {useAuth} from '../context/AuthContext.jsx'
import OrganizerShell from '../components/OrganizerShell.jsx'
import WorkspaceAnalytics from '../components/WorkspaceAnalytics.jsx'
export default function OrganizerAnalytics(){const {user}=useAuth();return <OrganizerShell active="analytics"><div className="workspace-intro"><h1>Статистика и аудитория</h1><p>Оцените интерес к своим афишам. Платные заказы не принимаются.</p></div><LoyaltySettings key={"loyalty"+user?.id}/><VisitorCRM key={user?.id}/><WorkspaceAnalytics/></OrganizerShell>}
