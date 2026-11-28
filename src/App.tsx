import { Route, Routes } from 'react-router'
import { Layout } from './components/Layout'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { Privacy } from './pages/Privacy'
import { Recipes } from './pages/Recipes'
import { Resume } from './pages/Resume'
import { Settings } from './pages/Settings'
import { Work } from './pages/Work'
import { YouTube } from './pages/YouTube'

function App() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/resume" element={<Resume />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/recipes" element={<Recipes />} />
        <Route path="/recipes/:id" element={<Recipes />} />
        <Route path="/youtube" element={<YouTube />} />
        <Route path="/work" element={<Work />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Layout>
  )
}

export default App
