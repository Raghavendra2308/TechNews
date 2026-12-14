import { createBrowserRouter } from 'react-router-dom'
import { NewsDashboard } from '../features/news/NewsDashboard'

export const router = createBrowserRouter([
  {
    path: '*',
    element: <NewsDashboard />,
  },
])
