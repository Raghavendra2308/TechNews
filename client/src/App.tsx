import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { NewsDashboard } from './NewsDashboard'

const queryClient = new QueryClient()

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <NewsDashboard />
    </QueryClientProvider>
  )
}
