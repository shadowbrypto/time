import { ThemeProvider } from "./components/theme-provider"
import { Layout } from "./components/layout"
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom"
import Timeline from "./pages/Timeline"
import Scheduler from "./pages/Scheduler"
import { lazy, Suspense } from "react"

// Trials that are not part of the app; loaded only when the address is opened.
const Lab = lazy(() => import("./pages/Lab"))

function App() {
  return (
    <ThemeProvider defaultTheme="system" storageKey="timetosync-theme">
      <Router>
        <Layout>
          <Routes>
            <Route path="/" element={<Navigate to="/timeline" replace />} />
            <Route path="/timeline" element={<Timeline />} />
            <Route path="/scheduler" element={<Scheduler />} />
            <Route path="/lab" element={<Suspense fallback={null}><Lab /></Suspense>} />
          </Routes>
        </Layout>
      </Router>
    </ThemeProvider>
  );
}

export default App;
