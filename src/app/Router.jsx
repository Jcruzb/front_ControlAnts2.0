import Financing from "../pages/Financing";
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import AppLayout from './AppLayout'
import AppShell from './AppShell'
import Dashboard from '../pages/Dashboard'
import AddExpense from '../pages/AddExpense'
import ExpensesList from '../pages/ExpensesList'
import IncomesList from '../pages/IncomesList'
import Budget from '../pages/Budget'
import RecurringPayments from '../pages/RecurringPayments'
import Categories from '../pages/Categories'
import Account from '../pages/Account'
import Login from '../pages/Login'
import Register from '../pages/Register'
import { useAuth } from '../hooks/useAuth'

const CopilotPage = lazy(() => import('../copilot/pages/CopilotPage'))
const Household = lazy(() => import("../household/Household"))
const NiloLab = lazy(() => import('../pages/NiloLab'))

function AuthLoadingScreen() {
  return (
    <AppLayout>
      <div className="flex min-h-[60vh] items-center justify-center text-sm text-slate-500">
        Comprobando sesión...
      </div>
    </AppLayout>
  )
}

function PrivateRoute({ children }) {
  const location = useLocation()
  const { authenticated, initialized } = useAuth()

  if (!initialized) {
    return <AuthLoadingScreen />
  }

  if (!authenticated) {
    return <Navigate to="/login" replace state={{ from: location }} />
  }

  // Hogar monta el marco con su propio título; el resto comparte el mismo marco.
  return location.pathname === "/household" ? children : <AppShell finance>{children}</AppShell>
}

function PublicOnlyRoute({ children }) {
  const location = useLocation()
  const { authenticated, initialized } = useAuth()

  if (!initialized) {
    return <AuthLoadingScreen />
  }

  if (authenticated) {
    const from = location.state?.from
    return <Navigate to={from ? {pathname:from.pathname, search:from.search, hash:from.hash} : "/"} replace />
  }

  return <AppLayout>{children}</AppLayout>
}

function Router() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
        <Route path="/register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
        <Route path="/" element={<Navigate to="/household" replace />} />
        <Route path="/budget" element={<PrivateRoute><Budget /></PrivateRoute>} />
        <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
        <Route path="/expenses" element={<PrivateRoute><ExpensesList /></PrivateRoute>} />
        <Route path="/incomes" element={<PrivateRoute><IncomesList /></PrivateRoute>} />
        <Route path="/expenses/new" element={<PrivateRoute><AddExpense /></PrivateRoute>} />
        <Route path="/household" element={<PrivateRoute><Suspense fallback={<p>Cargando hogar…</p>}><Household /></Suspense></PrivateRoute>} />
        <Route path="/financing" element={<PrivateRoute><Financing /></PrivateRoute>} />
        <Route path="/recurring" element={<PrivateRoute><RecurringPayments /></PrivateRoute>} />
        <Route path="/categories" element={<PrivateRoute><Categories /></PrivateRoute>} />
        <Route path="/account" element={<PrivateRoute><Account /></PrivateRoute>} />
        <Route path="/copilot" element={<PrivateRoute><Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Preparando Copiloto…</div>}><CopilotPage /></Suspense></PrivateRoute>} />
        <Route path="/nilo-lab" element={<PrivateRoute><Suspense fallback={<div className="py-20 text-center text-sm text-slate-500">Preparando a Nilo…</div>}><NiloLab /></Suspense></PrivateRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}

export default Router
