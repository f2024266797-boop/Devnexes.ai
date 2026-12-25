import {startVault} from './services/localVault.js';
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

startVault().finally(()=>createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
))
