import { LayoutDashboard } from 'lucide-react'
import NotAvailable from '../../components/ui/NotAvailable'

export default function AdminDashboard() {
  return (
    <NotAvailable
      icon={LayoutDashboard}
      eyebrow="Admin"
      title="Admin dashboard"
      text="The server doesn’t have admin reporting yet, so there are no live figures to show here."
      points={[
        'Planned: totals for users, open donations, claims and deliveries.',
        'Planned: a list of accounts with their role and status.',
      ]}
      links={[
        { to: '/admin/users', label: 'User management' },
        { to: '/', label: 'Back to FoodLoop' },
      ]}
    />
  )
}
