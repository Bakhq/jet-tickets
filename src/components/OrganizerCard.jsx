import { Link } from 'react-router-dom'
import JetLogo from './JetLogo.jsx'
export default function OrganizerCard({profile}) {
 return <Link className="community-org-card" to={`/organizers/${profile.organizer_id}`}>
  <div className="community-org-icon" aria-hidden="true"><JetLogo dark size={25} textClass="hidden"/></div>
  <div className="min-w-0 flex-1"><h3>{profile.display_name}</h3>{profile.city&&<p>{profile.city}</p>}{profile.bio&&<p className="community-bio-preview">{profile.bio}</p>}</div>
  <span aria-hidden="true" className="event-arrow">↗</span>
 </Link>
}
