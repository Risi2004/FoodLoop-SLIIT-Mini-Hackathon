import { lazy, Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import LandingPage from './pages/LandingPage'
import Layout from './components/layout/Layout'
import SmartLayout from './components/layout/SmartLayout'
import RequireRole from './components/auth/RequireRole'
import authService from './services/auth.service'
import { PageLoading } from './components/layout/PageOutlet'
import ScrollToTop from './components/layout/ScrollToTop'
import './App.css'

// Pages load on demand; the landing page ships in the main bundle.
const LoginPage = lazy(() => import('./pages/LoginPage'))
const SignupPage = lazy(() => import('./pages/SignupPage'))

const Home = lazy(() => import('./pages/Home'))
const About = lazy(() => import('./pages/About'))
const Demo = lazy(() => import('./pages/Demo'))
const Contact = lazy(() => import('./pages/Contact'))
const Delivery = lazy(() => import('./pages/Delivery'))
const MyPickups = lazy(() => import('./pages/MyPickups'))
const Profile = lazy(() => import('./pages/Profile'))
const EditProfile = lazy(() => import('./pages/EditProfile'))
const Notifications = lazy(() => import('./pages/Notifications'))
const Tracking = lazy(() => import('./pages/Tracking'))
const FollowDelivery = lazy(() => import('./pages/FollowDelivery'))

const DonorHome = lazy(() => import('./pages/donor/DonorHome'))
const NewDonation = lazy(() => import('./pages/donor/NewDonation'))
const MyDonations = lazy(() => import('./pages/donor/MyDonations'))
const DonorProfile = lazy(() => import('./pages/donor/DonorProfile'))
const DonorEditProfile = lazy(() => import('./pages/donor/DonorEditProfile'))

const ReceiverHome = lazy(() => import('./pages/receiver/ReceiverHome'))
const FindFood = lazy(() => import('./pages/receiver/FindFood'))
const MyClaims = lazy(() => import('./pages/receiver/MyClaims'))
const ReceiverProfile = lazy(() => import('./pages/receiver/ReceiverProfile'))
const ReceiverProfileEdit = lazy(() => import('./pages/receiver/ReceiverProfileEdit'))

const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy'))
const TermsConditions = lazy(() => import('./pages/TermsConditions'))
const DigitalReceipt = lazy(() => import('./pages/DigitalReceipt'))
const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard'))
const UserManagement = lazy(() => import('./pages/admin/UserManagement'))
const AdminReports = lazy(() => import('./pages/admin/Reports'))

/** Outlet-based role gate (same storage keys as driver RequireRole) */
function RoleOutlet({ allow = [] }) {
  const location = useLocation()

  if (!authService.isAuthenticated()) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  const role = (authService.getRole() || '').toUpperCase()
  const allowed = allow.map((value) => value.toUpperCase())

  if (allowed.length > 0 && !allowed.includes(role)) {
    return <Navigate to={authService.getDashboardPath(role)} replace />
  }

  return <Outlet />
}

/** Where the installed app opens: your own home if signed in, otherwise sign-in */
function AppStart() {
  if (!authService.isAuthenticated()) return <Navigate to="/login" replace />
  return <Navigate to={authService.getDashboardPath((authService.getRole() || '').toUpperCase())} replace />
}

function App() {
  return (
    <AuthProvider>
      <Router>
        <ScrollToTop />
        <div className="app-root">
          <Suspense fallback={<PageLoading />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/app" element={<AppStart />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<Navigate to="/signup/donor" replace />} />
              <Route path="/signup" element={<Navigate to="/signup/donor" replace />} />
              <Route path="/signup/:roleType" element={<SignupPage />} />

              <Route element={<SmartLayout />}>
                <Route path="/about" element={<About />} />
                <Route path="/demo" element={<Demo />} />
                <Route path="/contact" element={<Contact />} />
                <Route path="/privacy" element={<PrivacyPolicy />} />
                <Route path="/terms" element={<TermsConditions />} />
                <Route path="/receipt" element={<DigitalReceipt />} />
                <Route path="/receipt/:id" element={<DigitalReceipt />} />
              </Route>

              <Route element={<RoleOutlet allow={['ADMIN']} />}>
                <Route element={<SmartLayout />}>
                  <Route path="/admin" element={<AdminDashboard />} />
                  <Route path="/admin/users" element={<UserManagement />} />
                  <Route path="/admin/reports" element={<AdminReports />} />
                  <Route path="/admin/notifications" element={<Notifications />} />
                </Route>
              </Route>

              <Route element={<RoleOutlet allow={['DONOR', 'RECEIVER']} />}>
                <Route element={<SmartLayout />}>
                  <Route path="/follow/:trackingId" element={<FollowDelivery />} />
                </Route>
              </Route>

              <Route element={<RoleOutlet allow={['DONOR']} />}>
                <Route element={<Layout role="DONOR" />}>
                  <Route path="/donor" element={<DonorHome />} />
                  <Route path="/donor/new" element={<NewDonation />} />
                  <Route path="/donor/donations" element={<MyDonations />} />
                  <Route path="/donor/profile" element={<DonorProfile />} />
                  <Route path="/donor/profile/edit" element={<DonorEditProfile />} />
                  <Route path="/donor/notifications" element={<Notifications />} />
                </Route>
              </Route>

              <Route element={<RoleOutlet allow={['RECEIVER']} />}>
                <Route element={<Layout role="RECEIVER" />}>
                  <Route path="/receiver" element={<ReceiverHome />} />
                  <Route path="/receiver/find" element={<FindFood />} />
                  <Route path="/receiver/claims" element={<MyClaims />} />
                  <Route path="/receiver/profile" element={<ReceiverProfile />} />
                  <Route path="/receiver/profile/edit" element={<ReceiverProfileEdit />} />
                  <Route path="/receiver/notifications" element={<Notifications />} />
                </Route>
              </Route>

              <Route element={<RequireRole allow={['DRIVER']} />}>
                <Route element={<Layout role="DRIVER" />}>
                  <Route path="/driver" element={<Home />} />
                  <Route path="/delivery" element={<Delivery />} />
                  <Route path="/my-pickups" element={<MyPickups />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/profile/edit" element={<EditProfile />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/tracking/:id" element={<Tracking />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </div>
      </Router>
    </AuthProvider>
  )
}

export default App
