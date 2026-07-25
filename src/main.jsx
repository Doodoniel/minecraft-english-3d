import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './styles.css'

// StrictMode намеренно выключен: он дважды монтирует сцену и мир строится дважды
ReactDOM.createRoot(document.getElementById('root')).render(<App />)
