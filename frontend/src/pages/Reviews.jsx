import { Star } from 'lucide-react'
import NotAvailable from '../components/ui/NotAvailable'
import authService from '../services/auth.service'

export default function Reviews() {
  const role = authService.getRole()
  const home = role ? authService.getDashboardPath(role) : '/'

  return (
    <NotAvailable
      icon={Star}
      eyebrow="Not available yet"
      title="Reviews"
      text="Rating donors, receivers and drivers after a delivery isn’t part of FoodLoop yet."
      points={[
        'Every finished delivery has a receipt you can print or share.',
        'If something went wrong with a pickup or delivery, tell us through Contact.',
      ]}
      links={[
        { to: '/contact', label: 'Give feedback' },
        { to: home, label: role ? 'Back to home' : 'Back to FoodLoop' },
      ]}
    />
  )
}
