import { Users } from 'lucide-react'
import NotAvailable from '../../components/ui/NotAvailable'

export default function UserManagement() {
  return (
    <NotAvailable
      icon={Users}
      eyebrow="Admin"
      title="User management"
      text="There’s no admin endpoint for listing or managing accounts yet, so this page has nothing real to show."
      points={[
        'Planned: search accounts by name, email or role.',
        'Planned: verify organisations and suspend accounts.',
      ]}
      links={[
        { to: '/admin', label: 'Admin dashboard' },
        { to: '/', label: 'Back to FoodLoop' },
      ]}
    />
  )
}
