import { Redirect, Route, Router, Switch } from 'wouter'
import Home from './pages/Home'
import NotFound from './pages/NotFound'

function App() {
  return (
    <Router base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <Switch>
        <Route path="/" component={Home} />
        {/* Os projetos abrem na própria home; links antigos continuam funcionando. */}
        <Route path="/projeto/:id">{params => <Redirect to={`/?projeto=${params.id}`} replace />}</Route>
        <Route component={NotFound} />
      </Switch>
    </Router>
  )
}

export default App
