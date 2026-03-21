import { Routes, Route } from 'react-router-dom'
import Layout from '@/components/Layout/Layout'
import Dashboard from '@/pages/Dashboard'
import FileBrowser from '@/pages/FileBrowser'
import Logs from '@/pages/Logs'
import Services from '@/pages/Services'
import Visitors from '@/pages/Visitors'

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/files/*" element={<FileBrowser />} />
        <Route path="/logs" element={<Logs />} />
        <Route path="/logs/:name" element={<Logs />} />
        <Route path="/services" element={<Services />} />
        <Route path="/visitors" element={<Visitors />} />
      </Routes>
    </Layout>
  )
}

export default App
