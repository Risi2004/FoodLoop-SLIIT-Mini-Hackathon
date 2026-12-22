import { MessageSquare } from 'lucide-react'
import NotAvailable from '../components/ui/NotAvailable'
import authService from '../services/auth.service'

export default function Messages() {
  const role = authService.getRole()
  const home = role ? authService.getDashboardPath(role) : '/'

  return (
    <NotAvailable
      icon={MessageSquare}
      eyebrow="Not available yet"
      title="Messages"
      text="Direct messages between donors, receivers and drivers aren’t part of FoodLoop yet."
      points={[
        'Pickup details are on each pickup card and its route page.',
        'Delivery progress shows on My claims and in Notifications.',
        'For anything else, our team reads every message sent through Contact.',
      ]}
      links={[
        { to: '/contact', label: 'Contact us' },
        { to: home, label: role ? 'Back to home' : 'Back to FoodLoop' },
      ]}
    />
  )
}
