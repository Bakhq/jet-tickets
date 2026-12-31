import {miniLang} from './lib/mini.js'
import {resume} from './lib/miniAuth.js'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import '@fontsource-variable/jost'
import './index.css'
import './lib/pwa.js'
import App from './App.jsx'
import { AuthProvider } from './context/AuthContext.jsx'

// Fallback for static hosts. The edge must also send frame-ancestors.
if (window.top !== window.self) {
  document.body.replaceChildren(document.createTextNode('Jetūna · Откройте jetona.ru в отдельной вкладке'))
} else mount()

async function mount(){
  if(miniLang){
    try{await Promise.race([resume(),new Promise(resolve=>setTimeout(resolve,5500))])}catch{/* ordinary sign in remains available */}
  }
  createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)

}
